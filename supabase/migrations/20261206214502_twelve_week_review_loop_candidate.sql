-- LOCAL UNRELEASED CANDIDATE. Explicit owner decisions, no backfill/activation.
begin;
create function private.review_loop_candidate_ready() returns boolean language sql stable
security invoker set search_path=pg_catalog as $$ select false $$;
revoke all on function private.review_loop_candidate_ready() from public,anon;
grant execute on function private.review_loop_candidate_ready() to authenticated;

create table public.guidance_loop_episodes(
 id uuid primary key default gen_random_uuid(), client_id uuid not null references public.clients(id),
 started_on date not null, pwd_session_id uuid not null references public.sessions(id), pwd_version_hash text not null,
 presence_agreement text not null check(length(btrim(presence_agreement)) between 1 and 1000),
 decisions_agreement text not null check(length(btrim(decisions_agreement)) between 1 and 1000),
 opened_by uuid not null references public.profiles(id), opened_at timestamptz not null default now(),
 closed_at timestamptz, closed_by uuid references public.profiles(id),
 predecessor_episode_id uuid references public.guidance_loop_episodes(id), closed_by_decision_id uuid,
 unique(id,client_id));
create unique index guidance_loop_one_open on public.guidance_loop_episodes(client_id) where closed_at is null;
create table public.guidance_focus_versions(
 id uuid primary key default gen_random_uuid(), client_id uuid not null references public.clients(id),
 episode_id uuid not null, version integer not null check(version>0),
 focus text not null check(length(btrim(focus)) between 1 and 4000),
 rationale text not null check(length(btrim(rationale)) between 1 and 4000),
 supersedes_id uuid references public.guidance_focus_versions(id), is_current boolean not null default true,
 request_id uuid not null, created_by uuid not null references public.profiles(id), created_at timestamptz not null default now(),
 foreign key(episode_id,client_id) references public.guidance_loop_episodes(id,client_id),
 unique(id,client_id),unique(episode_id,version),unique(client_id,request_id));
create unique index guidance_focus_one_current on public.guidance_focus_versions(episode_id) where is_current;
alter table public.home_plans add column guidance_episode_id uuid,
 add column focus_version_id uuid, add column next_review_on date,
 add foreign key(guidance_episode_id,client_id) references public.guidance_loop_episodes(id,client_id),
 add foreign key(focus_version_id,client_id) references public.guidance_focus_versions(id,client_id);
create table public.guidance_loop_reviews(
 id uuid primary key, client_id uuid not null references public.clients(id), episode_id uuid not null,
 focus_version_id uuid not null, home_plan_id uuid not null,
 anchor_week integer not null check(anchor_week in (4,8,12)), reviewed_on date not null,
 interpretation text not null check(length(btrim(interpretation)) between 1 and 4000),
 decision text not null check(decision in ('continue','change','pause','refer','close')),
 rationale text not null check(length(btrim(rationale)) between 1 and 4000),
 presence_agreement text not null check(length(btrim(presence_agreement)) between 1 and 1000),
 decisions_agreement text not null check(length(btrim(decisions_agreement)) between 1 and 1000),
 next_review_on date, selected_sources jsonb not null,
 context_manifest jsonb not null,context_sha256 text not null check(context_sha256 ~ '^[a-f0-9]{64}$'),
 created_by uuid not null references public.profiles(id), recorded_at timestamptz not null default now(),
 foreign key(episode_id,client_id) references public.guidance_loop_episodes(id,client_id),
 foreign key(focus_version_id,client_id) references public.guidance_focus_versions(id,client_id),
 foreign key(home_plan_id,client_id) references public.home_plans(id,client_id),unique(id,client_id));
alter table public.client_cycle_decisions add column loop_review_id uuid,
 add foreign key(loop_review_id,client_id) references public.guidance_loop_reviews(id,client_id);

do $rls$
declare t text;begin
 foreach t in array array['guidance_loop_episodes','guidance_focus_versions','guidance_loop_reviews'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy review_loop_owner on public.%I for select to authenticated using (private.is_trainer() and private.trainer_mfa_satisfied() and private.trainer_owns_client(client_id))',t);
  execute format('create trigger audit_sensitive_row_change after insert or update or delete on public.%I for each row execute function public.audit_sensitive_row_change()',t);
 end loop;
end $rls$;
-- Explicit inventory extends the existing lifecycle, no independent deletion policy.
insert into private.privacy_lifecycle_inventory values
 ('guidance_loop_reviews','r.client_id=$1',7,true),('guidance_focus_versions','r.client_id=$1',45,true),
 ('guidance_loop_episodes','r.client_id=$1',46,true);

create function private.review_loop_actor(p_client_id uuid) returns uuid language plpgsql stable
security invoker set search_path=pg_catalog,public,private as $$
begin
 perform private.require_trainer_aal2_for_guidance(p_client_id);
 if not private.trainer_owns_client(p_client_id) then raise exception 'owner required' using errcode='42501';end if;
 if not private.review_loop_candidate_ready() then raise exception 'local review candidate closed' using errcode='55000';end if;
 return private.current_profile_id();
end $$;
revoke all on function private.review_loop_actor(uuid) from public,anon,authenticated;

create function public.open_guidance_loop(p_client_id uuid,p_started_on date,p_presence text,p_decisions text,p_previous_decision_id uuid default null)
returns public.guidance_loop_episodes language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; start_state jsonb; result public.guidance_loop_episodes%rowtype; previous public.guidance_loop_episodes%rowtype;
begin
 actor:=private.review_loop_actor(p_client_id);
 perform 1 from public.clients where id=p_client_id for update;
 perform private.review_loop_actor(p_client_id);
 if p_started_on is null or p_started_on>current_date or length(btrim(coalesce(p_presence,''))) not between 1 and 1000
 or length(btrim(coalesce(p_decisions,''))) not between 1 and 1000 then raise exception 'explicit start and independent Presence/Decisions required' using errcode='22023';end if;
 if exists(select 1 from public.home_plans where client_id=p_client_id and status='active' and deleted_at is null) then
  raise exception 'retire prior instruction explicitly before opening a new episode' using errcode='23514';end if;
 select * into previous from public.guidance_loop_episodes where client_id=p_client_id order by opened_at desc limit 1;
 if previous.id is not null and (previous.closed_at is null or previous.closed_by_decision_id is distinct from p_previous_decision_id) then raise exception 'exact preceding next-episode decision required' using errcode='23514';end if;
 start_state:=private.guidance_start_state(p_client_id);
 if coalesce((start_state->>'allowed')::boolean,false) is not true then raise exception 'current START required' using errcode='23514';end if;
 insert into public.guidance_loop_episodes(client_id,started_on,pwd_session_id,pwd_version_hash,presence_agreement,decisions_agreement,opened_by,predecessor_episode_id)
 values(p_client_id,p_started_on,(start_state->>'pwdSessionId')::uuid,start_state->>'pwdVersionHash',btrim(p_presence),btrim(p_decisions),actor,previous.id) returning * into result;
 return result;
end $$;

create function public.set_guidance_focus(p_episode_id uuid,p_expected_version integer,p_focus text,p_rationale text,p_request_id uuid)
returns public.guidance_focus_versions language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare ep public.guidance_loop_episodes%rowtype; prior public.guidance_focus_versions%rowtype; result public.guidance_focus_versions%rowtype; actor uuid;
begin
 select * into ep from public.guidance_loop_episodes where id=p_episode_id;
 if ep.id is null then raise exception 'episode unavailable' using errcode='42501';end if;
 actor:=private.review_loop_actor(ep.client_id);perform 1 from public.clients where id=ep.client_id for update;
 perform private.review_loop_actor(ep.client_id);
 select * into ep from public.guidance_loop_episodes where id=p_episode_id;
 if ep.closed_at is not null or p_request_id is null or length(btrim(coalesce(p_focus,''))) not between 1 and 4000
 or length(btrim(coalesce(p_rationale,''))) not between 1 and 4000 then raise exception 'explicit focus decision required' using errcode='22023';end if;
 select * into result from public.guidance_focus_versions where client_id=ep.client_id and request_id=p_request_id;
 if found then
  if result.episode_id<>ep.id or result.focus<>btrim(p_focus) or result.rationale<>btrim(p_rationale) then raise exception 'focus request conflict' using errcode='22023';end if;
  return result;
 end if;
 select * into prior from public.guidance_focus_versions where episode_id=ep.id and is_current for update;
 if p_expected_version is distinct from coalesce(prior.version,0) then raise exception 'focus revision changed' using errcode='40001';end if;
 if exists(select 1 from public.home_plans where client_id=ep.client_id and status='active' and deleted_at is null) then
  raise exception 'withdraw current instruction explicitly before changing focus' using errcode='23514';end if;
 update public.guidance_focus_versions set is_current=false where id=prior.id;
 insert into public.guidance_focus_versions(client_id,episode_id,version,focus,rationale,supersedes_id,request_id,created_by)
 values(ep.client_id,ep.id,coalesce(prior.version,0)+1,btrim(p_focus),btrim(p_rationale),prior.id,p_request_id,actor) returning * into result;
 return result;
end $$;

create function private.review_focus_valid(p public.home_plans) returns boolean language sql stable security definer
set search_path=pg_catalog,public,private as $$
 select case when p.guidance_episode_id is null and not exists(select 1 from public.guidance_loop_episodes e where e.client_id=p.client_id and e.closed_at is null)
 then true else private.review_loop_candidate_ready() and exists(select 1 from public.guidance_loop_episodes e
 join public.guidance_focus_versions f on f.episode_id=e.id and f.client_id=e.client_id
 where e.id=p.guidance_episode_id and e.client_id=p.client_id and e.closed_at is null
 and f.id=p.focus_version_id and f.is_current and p.next_review_on is not null
 and e.pwd_session_id=(private.guidance_start_state(e.client_id)->>'pwdSessionId')::uuid
 and e.pwd_version_hash=private.guidance_start_state(e.client_id)->>'pwdVersionHash') end
$$;
revoke all on function private.review_focus_valid(public.home_plans) from public,anon;
grant execute on function private.review_focus_valid(public.home_plans) to authenticated;

create function public.bind_guidance_focus(p_home_plan_id uuid,p_focus_version_id uuid,p_expected_revision integer,p_next_review_on date)
returns public.home_plans language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare p public.home_plans%rowtype; f public.guidance_focus_versions%rowtype;
begin
 select * into p from public.home_plans where id=p_home_plan_id;
 perform private.review_loop_actor(p.client_id);perform 1 from public.clients where id=p.client_id for update;
 perform private.review_loop_actor(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id for update;
 select * into f from public.guidance_focus_versions where id=p_focus_version_id and client_id=p.client_id and is_current;
 if f.id is null or p.status<>'draft' or p.approved_at is not null or p.content_revision is distinct from p_expected_revision
 or p_next_review_on is null or p_next_review_on<current_date then raise exception 'current focus, editable exact draft and review point required' using errcode='40001';end if;
 update public.home_plans set focus_version_id=f.id,guidance_episode_id=f.episode_id,next_review_on=p_next_review_on where id=p.id returning * into p;
 return p;
end $$;
-- Fail closed for bypass through the pre-existing publish/approval functions.
create function private.review_plan_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public,private as $$
begin
 if (new.approved_at is not null and (tg_op='INSERT' or old.approved_at is null))
 or (new.status='active' and (tg_op='INSERT' or old.status<>'active')) then
  if private.review_loop_candidate_ready() and (new.focus_version_id is null or not private.review_focus_valid(new)) then
   raise exception 'exact current focus and episode required' using errcode='23514';end if;
  if new.focus_version_id is not null and not private.review_focus_valid(new) then raise exception 'stale focus binding' using errcode='23514';end if;
  if new.focus_version_id is not null and (new.next_review_on is null or new.next_review_on<current_date) then raise exception 'select a future Review point before new approval/publication' using errcode='23514';end if;
 end if;
 return new;
end $$;
create trigger review_loop_plan_guard before insert or update on public.home_plans for each row execute function private.review_plan_guard();
alter function private.guidance_plan_currently_qualified(public.home_plans) rename to guidance_plan_qualified_pre_loop;
create function private.guidance_plan_currently_qualified(p_plan public.home_plans) returns boolean language sql stable security invoker set search_path=pg_catalog,public,private as $$
 select private.guidance_plan_qualified_pre_loop(p_plan) and private.review_focus_valid(p_plan)
$$;
alter function private.training_program_snapshot(uuid) rename to training_program_snapshot_pre_loop;
create function private.training_program_snapshot(p_plan_id uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public,private as $$
 select jsonb_set(private.training_program_snapshot_pre_loop(p.id),'{plan}',
 (private.training_program_snapshot_pre_loop(p.id)->'plan')||jsonb_build_object('focusVersionId',p.focus_version_id,'episodeId',p.guidance_episode_id,'nextReviewOn',p.next_review_on))
 ||jsonb_build_object('items',coalesce((select jsonb_agg(i||jsonb_build_object('focusVersionId',p.focus_version_id,'clientSafePurpose',p.focus))
 from jsonb_array_elements(private.training_program_snapshot_pre_loop(p.id)->'items') i),'[]'::jsonb))
 from public.home_plans p where p.id=p_plan_id
$$;

revoke all on function private.guidance_plan_currently_qualified(public.home_plans),private.training_program_snapshot(uuid) from public,anon;
revoke all on function private.guidance_plan_currently_qualified(public.home_plans),private.training_program_snapshot(uuid) from authenticated;

-- Exact immutable source adapter. No invented updated_at for T1 rows.
create function private.capture_loop_evidence(p_client_id uuid,item jsonb) returns jsonb language plpgsql
security invoker set search_path=pg_catalog,public,private as $$
declare t text:=item->>'table'; rid uuid:=(item->>'id')::uuid; row jsonb; at text; excerpt text; h text; rev integer;
begin
 if t in ('guidance_training_checkpoints','guidance_training_decisions') then
  if not private.review_loop_candidate_ready() then raise exception 'review candidate closed' using errcode='55000';end if;
  execute format('select to_jsonb(s) from public.%I s where id=$1 and client_id=$2 for share',t) into row using rid,p_client_id;
  if row is null then raise exception 'same-client source unavailable' using errcode='42501';end if;
  if t='guidance_training_checkpoints' then
   rev:=(row->>'revision')::integer;at:=row->>'recorded_at';
   excerpt:='Zapis wykonania ('||(row->>'status')||'), rewizja '||rev::text||E'\n'||(row->'payload')::text;
  else
   rev:=(row->>'checkpoint_revision')::integer;at:=row->>'created_at';
   if not exists(select 1 from public.guidance_training_checkpoints c where c.id=(row->>'checkpoint_id')::uuid and c.client_id=p_client_id and c.execution_id=(row->>'execution_id')::uuid and c.revision=rev) then raise exception 'decision source lineage mismatch' using errcode='23514';end if;
   excerpt:=concat_ws(E'\n',row->>'interpretation',row->>'decision');
  end if;
  h:=encode(sha256(convert_to(row::text,'UTF8')),'hex');
  if (item->>'revision')::integer is distinct from rev or (item->>'recorded_at')::timestamptz is distinct from at::timestamptz
   or item->>'source_sha256' is distinct from h then raise exception 'immutable source version mismatch' using errcode='40001';end if;
  return jsonb_build_object('table',t,'id',rid,'revision',rev,'recorded_at',at,'source_sha256',h,'date',at,'excerpt',left(excerpt,12000),'captured_at',now());
 end if;
 if t is null or t not in ('sessions','assessment_results','guidance_events','body_measurements','training_load_observations','home_plans') then raise exception 'unsupported source' using errcode='22023';end if;
 execute format('select to_jsonb(s) from public.%I s where id=$1 and client_id=$2 and deleted_at is null for share',t) into row using rid,p_client_id;
 if row is null then raise exception 'same-client source unavailable' using errcode='42501';end if;
 if nullif(item->>'updated_at','') is null or (item->>'updated_at')::timestamptz is distinct from (row->>'updated_at')::timestamptz then raise exception 'source changed' using errcode='40001';end if;
 case t
 when 'sessions' then at:=row->>'date';excerpt:=concat_ws(E'\n',row->>'trainer_observation',row->>'trainer_decision',row->>'client_summary');
 when 'assessment_results' then at:=row->>'performed_at';excerpt:=concat_ws(E'\n',row->>'test_name',row->>'result_text',row->>'interpretation');
 when 'guidance_events' then
  if row->>'kind' not in ('client_checkin','daily_step','client_contact_request') then raise exception 'original client response required' using errcode='22023';end if;
  at:=row->>'event_date';excerpt:=coalesce(row->'payload'->>'note',row->'payload'->>'response');
 when 'home_plans' then
  if row->>'published_at' is null then raise exception 'published source required' using errcode='22023';end if;
  at:=row->>'published_at';excerpt:=concat_ws(E'\n',row->>'title',row->>'focus',row->>'instructions',row->>'frequency',row->>'duration');
 when 'body_measurements' then at:=row->>'measured_at';excerpt:=concat_ws(E'\n',row->>'trainer_interpretation',row->>'client_summary');
 when 'training_load_observations' then at:=row->>'observed_at';excerpt:=concat_ws(E'\n',row->>'trainer_note',row->>'client_summary');
 end case;
 if at is null or nullif(btrim(excerpt),'') is null then raise exception 'dated descriptive source required' using errcode='22023';end if;
 return jsonb_build_object('table',t,'id',rid,'date',at,'source_updated_at',row->>'updated_at','excerpt',left(excerpt,12000),'captured_at',now());
end $$;
revoke all on function private.capture_loop_evidence(uuid,jsonb) from public,anon,authenticated;

-- Server-defined current context. Hashes/identities only; no payload copied to token/audit.
-- Mirrors existing UWAGA sources, with exact Focus/release/T1 decision lineage.
create function private.loop_review_context(p_client_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare t text;rows jsonb;manifest jsonb:='{}';submitted jsonb;
begin
 foreach t in array array['sessions','training_load_observations','pre_session_checks','guidance_events',
 'trainer_signal_reviews','guidance_training_attention_sources','guidance_training_executions',
 'guidance_training_checkpoints','guidance_training_decisions','home_plans','home_plan_items',
 'guidance_focus_versions','guidance_loop_episodes','guidance_loop_reviews','assessment_results','body_measurements'] loop
  execute format('select coalesce(jsonb_agg(jsonb_build_object(''id'',r.id,''sha256'',encode(sha256(convert_to(to_jsonb(r)::text,''UTF8'')),''hex'')) order by r.id),''[]''::jsonb) from public.%I r where r.client_id=$1',t)
   into rows using p_client_id;
  manifest:=manifest||jsonb_build_object(t,rows);
 end loop;
 select jsonb_build_array(jsonb_build_object('id',c.id,'sha256',encode(sha256(convert_to(to_jsonb(c)::text,'UTF8')),'hex'))) into rows from public.clients c where c.id=p_client_id;
 manifest:=manifest||jsonb_build_object('clients',coalesce(rows,'[]'::jsonb));
 -- Existing projection preserves draft/consent boundary: do not hash hidden drafts.
 submitted:=public.trainer_questionnaire_submissions(p_client_id);
 manifest:=manifest||jsonb_build_object('submittedPwd',jsonb_build_object('sha256',encode(sha256(convert_to(submitted::text,'UTF8')),'hex')));
 return jsonb_build_object('manifest',manifest,'sha256',encode(sha256(convert_to(manifest::text,'UTF8')),'hex'));
end $$;
revoke all on function private.loop_review_context(uuid) from public,anon,authenticated;

create function public.guidance_loop_snapshot(p_client_id uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare sources jsonb;context jsonb;begin
 perform private.require_trainer_aal2_for_guidance(p_client_id);
 if not private.trainer_owns_client(p_client_id) then raise exception 'owner required' using errcode='42501';end if;
 if not private.review_loop_candidate_ready() then return jsonb_build_object('enabled',false);end if;
 select coalesce(jsonb_agg(x order by x->>'recorded_at',x->>'id'),'[]'::jsonb) into sources from (
  select jsonb_build_object('table','guidance_training_checkpoints','id',c.id,'revision',c.revision,'recorded_at',c.recorded_at,
   'source_sha256',encode(sha256(convert_to(to_jsonb(c)::text,'UTF8')),'hex'),'status',c.status,'payload',c.payload,'execution_id',c.execution_id) x
  from public.guidance_training_checkpoints c where c.client_id=p_client_id
  union all
  select jsonb_build_object('table','guidance_training_decisions','id',d.id,'revision',d.checkpoint_revision,'recorded_at',d.created_at,
   'source_sha256',encode(sha256(convert_to(to_jsonb(d)::text,'UTF8')),'hex'),'interpretation',d.interpretation,'decision',d.decision,'execution_id',d.execution_id) x
  from public.guidance_training_decisions d where d.client_id=p_client_id
 ) q;
 context:=private.loop_review_context(p_client_id);
 return jsonb_build_object('enabled',true,'contextSha256',context->>'sha256','contextManifest',context->'manifest','episodes',coalesce((select jsonb_agg(to_jsonb(e) order by opened_at) from public.guidance_loop_episodes e where client_id=p_client_id),'[]'::jsonb),
 'focusVersions',coalesce((select jsonb_agg(to_jsonb(f) order by created_at) from public.guidance_focus_versions f where client_id=p_client_id),'[]'::jsonb),
 'reviews',coalesce((select jsonb_agg(to_jsonb(r) order by reviewed_on,recorded_at) from public.guidance_loop_reviews r where client_id=p_client_id),'[]'::jsonb),'trainingSources',sources);
end $$;

create function public.record_guidance_review(p_episode_id uuid,p_review_id uuid,p_anchor_week integer,p_reviewed_on date,
 p_focus_version_id uuid,p_home_plan_id uuid,p_interpretation text,p_decision text,p_rationale text,
 p_presence text,p_decisions text,p_next_review_on date,p_sources jsonb,p_expected_context_sha256 text default null)
returns public.guidance_loop_reviews language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare ep public.guidance_loop_episodes%rowtype; f public.guidance_focus_versions%rowtype; result public.guidance_loop_reviews%rowtype; item jsonb; actor uuid; context jsonb;
begin
 select * into ep from public.guidance_loop_episodes where id=p_episode_id;
 actor:=private.review_loop_actor(ep.client_id);perform 1 from public.clients where id=ep.client_id for update;
 perform private.review_loop_actor(ep.client_id);
 select * into ep from public.guidance_loop_episodes where id=p_episode_id;
 if ep.closed_at is not null or p_review_id is null or p_anchor_week not in (4,8,12) or p_reviewed_on is null or p_reviewed_on<ep.started_on or p_reviewed_on>current_date or p_next_review_on<p_reviewed_on
 or p_decision is null or p_decision not in ('continue','change','pause','refer','close')
 or length(btrim(coalesce(p_interpretation,''))) not between 1 and 4000 or length(btrim(coalesce(p_rationale,''))) not between 1 and 4000
 or length(btrim(coalesce(p_presence,''))) not between 1 and 1000 or length(btrim(coalesce(p_decisions,''))) not between 1 and 1000
 or jsonb_typeof(p_sources) is distinct from 'array' or jsonb_array_length(p_sources) not between 1 and 7
 then raise exception 'explicit review, decision, independent Presence/Decisions and selected evidence required' using errcode='22023';end if;
 select * into f from public.guidance_focus_versions where id=p_focus_version_id and episode_id=ep.id and is_current;
 if f.id is null or not exists(select 1 from public.home_plans where id=p_home_plan_id and client_id=ep.client_id and focus_version_id=f.id and published_at is not null) then raise exception 'exact same-client focus/release required' using errcode='42501';end if;
 if p_decision in ('pause','refer','close') and exists(select 1 from public.home_plans where client_id=ep.client_id and status='active' and deleted_at is null) then
  raise exception 'withdraw actionable guidance explicitly before pause/referral/closure review' using errcode='23514';end if;
 if p_decision in ('continue','change') and not exists(select 1 from public.home_plans p where p.id=p_home_plan_id and private.guidance_plan_currently_qualified(p)) then
  raise exception 'Review requires exact current qualified release' using errcode='42501';end if;
 if p_decision in ('pause','refer','close') and p_home_plan_id is distinct from
  (select p.id from public.home_plans p where p.guidance_episode_id=ep.id and p.focus_version_id=f.id and p.published_at is not null and p.withdrawn_at is not null and p.deleted_at is null
   order by p.published_at desc,p.release_version desc,p.id desc limit 1) then
  raise exception 'Review requires latest explicitly withdrawn release' using errcode='42501';end if;

 for item in select * from jsonb_array_elements(p_sources) loop perform private.capture_loop_evidence(ep.client_id,item);end loop;
 select * into result from public.guidance_loop_reviews where id=p_review_id;
 if found then
  if result.episode_id<>ep.id or result.reviewed_on<>p_reviewed_on or result.anchor_week<>p_anchor_week or result.selected_sources is distinct from p_sources
   or result.decision<>p_decision or result.interpretation<>btrim(p_interpretation) or result.rationale<>btrim(p_rationale)
   or result.focus_version_id<>p_focus_version_id or result.home_plan_id<>p_home_plan_id
   or result.context_sha256 is distinct from p_expected_context_sha256
   or result.presence_agreement<>btrim(p_presence) or result.decisions_agreement<>btrim(p_decisions) or result.next_review_on is distinct from p_next_review_on
  then raise exception 'review request conflict' using errcode='22023';end if;
  return result;
 end if;
 context:=private.loop_review_context(ep.client_id);
 if p_expected_context_sha256 is null or p_expected_context_sha256 is distinct from context->>'sha256' then raise exception 'Review context changed; reload canonical attention and evidence' using errcode='40001';end if;
 insert into public.guidance_loop_reviews(id,client_id,episode_id,focus_version_id,home_plan_id,anchor_week,reviewed_on,interpretation,decision,rationale,presence_agreement,decisions_agreement,next_review_on,selected_sources,context_manifest,context_sha256,created_by)
 values(p_review_id,ep.client_id,ep.id,f.id,p_home_plan_id,p_anchor_week,p_reviewed_on,btrim(p_interpretation),p_decision,btrim(p_rationale),btrim(p_presence),btrim(p_decisions),p_next_review_on,p_sources,context->'manifest',context->>'sha256',actor) returning * into result;
 update public.clients set next_review_date=p_next_review_on where id=ep.client_id;
 -- No focus/release/access/relationship update occurs here.
 return result;
end $$;

create function private.loop_next_episode_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public,private as $$
begin
 if private.review_loop_candidate_ready() and exists(select 1 from public.guidance_loop_episodes where client_id=new.client_id and closed_at is null) then
  if new.loop_review_id is null or not exists(select 1 from public.guidance_loop_reviews r join public.guidance_focus_versions f on f.id=r.focus_version_id
    where r.id=new.loop_review_id and r.client_id=new.client_id and r.anchor_week=12 and f.is_current)
  then raise exception 'next-episode decision requires exact week12 Review' using errcode='23514';end if;
 end if;return new;
end $$;
create trigger loop_next_episode_guard before insert on public.client_cycle_decisions for each row execute function private.loop_next_episode_guard();

-- Existing report publication/private-note contract stays; only source adapter changes.
create or replace function public.create_evidence_report(p_client_id uuid,p_title text,p_report jsonb,p_sources jsonb)
returns public.reports language plpgsql security definer
set search_path=pg_catalog,public,private,auth as $$
declare item jsonb; captured jsonb:='[]'; source_row jsonb; source_date text; excerpt text;
 source_table text; source_id uuid; field text; r public.reports%rowtype;
begin
 perform private.require_trainer_aal2_for_guidance(p_client_id);
 if jsonb_typeof(p_report) is distinct from 'object' or jsonb_typeof(p_sources) is distinct from 'array' then
  raise exception 'manual report and evidence required' using errcode='22023';
 end if;
 if jsonb_array_length(p_sources) not between 3 and 7 then
  raise exception 'choose 3 to 7 dated evidence records' using errcode='22023';
 end if;
 foreach field in array array['start_goal','start_capability','change','interpretation','decision','current_capability','next_step','client_material'] loop
  if nullif(btrim(p_report->>field),'') is null or length(p_report->>field)>12000 then
   raise exception 'manual report field required: %',field using errcode='22023';
  end if;
 end loop;
 if nullif(btrim(p_title),'') is null or length(p_title)>240 then raise exception 'title required' using errcode='22023'; end if;
 if (select count(distinct (x->>'table',x->>'id')) from jsonb_array_elements(p_sources) x)<>jsonb_array_length(p_sources) then
  raise exception 'evidence must identify distinct records' using errcode='22023';
 end if;
 for item in select * from jsonb_array_elements(p_sources) loop
  captured:=captured||jsonb_build_array(private.capture_loop_evidence(p_client_id,item));
 end loop;
 insert into public.reports(client_id,type,audience,status,title,content,created_by,workflow_version,evidence_snapshot,trainer_working_notes)
 values(p_client_id,'twelveWeeks','client','draft',btrim(p_title),btrim(p_report->>'client_material'),private.current_profile_id(),1,captured,
   jsonb_build_object('start_goal',p_report->>'start_goal','start_capability',p_report->>'start_capability','change',p_report->>'change',
    'interpretation',p_report->>'interpretation','decision',p_report->>'decision','current_capability',p_report->>'current_capability','next_step',p_report->>'next_step'))
 returning * into r;
 return r;
end $$;

revoke all on function public.create_evidence_report(uuid,text,jsonb,jsonb) from public,anon;
grant execute on function public.create_evidence_report(uuid,text,jsonb,jsonb) to authenticated;
alter table public.guidance_loop_episodes add foreign key(closed_by_decision_id) references public.client_cycle_decisions(id) on delete set null;
-- Require retained next-episode links to be removed before referenced review data.
update private.privacy_lifecycle_inventory set erase_order=6 where table_name='client_cycle_decisions';

create function private.loop_history_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public,private as $$
begin
 if private.privacy_erasure_guard_allowed() then if tg_op='DELETE' then return old;else return new;end if;end if;
 if tg_op='DELETE' then raise exception 'loop history requires controlled erasure' using errcode='23514';end if;
 if tg_table_name='guidance_focus_versions' then
  if new.is_current=false and old.is_current=true and (to_jsonb(new)-'is_current')=(to_jsonb(old)-'is_current') then return new;end if;
 end if;
 if tg_table_name='guidance_loop_episodes' then
  if old.closed_at is null and new.closed_at is not null and (to_jsonb(new)-array['closed_at','closed_by','closed_by_decision_id'])=(to_jsonb(old)-array['closed_at','closed_by','closed_by_decision_id']) then return new;end if;
 end if;
 raise exception 'loop source history is immutable' using errcode='23514';
end $$;
create trigger loop_episode_history before update or delete on public.guidance_loop_episodes for each row execute function private.loop_history_guard();
create trigger loop_focus_history before update or delete on public.guidance_focus_versions for each row execute function private.loop_history_guard();
create trigger loop_review_history before update or delete on public.guidance_loop_reviews for each row execute function private.loop_history_guard();

create function public.close_guidance_loop(p_episode_id uuid,p_next_decision_id uuid) returns public.guidance_loop_episodes
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare ep public.guidance_loop_episodes%rowtype; actor uuid;
begin
 select * into ep from public.guidance_loop_episodes where id=p_episode_id;
 actor:=private.review_loop_actor(ep.client_id);perform 1 from public.clients where id=ep.client_id for update;
 perform private.review_loop_actor(ep.client_id);
 select * into ep from public.guidance_loop_episodes where id=p_episode_id;
 if exists(select 1 from public.home_plans where client_id=ep.client_id and status='active' and deleted_at is null) then
  raise exception 'withdraw current instruction explicitly before closing an episode' using errcode='23514';end if;
 if not exists(select 1 from public.client_cycle_decisions d join public.guidance_loop_reviews r on r.id=d.loop_review_id
 where d.id=p_next_decision_id and d.client_id=ep.client_id and r.episode_id=ep.id and r.anchor_week=12
 and exists(select 1 from public.guidance_focus_versions f where f.id=r.focus_version_id and f.episode_id=ep.id and f.is_current)) then
  raise exception 'exact next-episode decision required' using errcode='42501';end if;
 update public.guidance_loop_episodes set closed_at=now(),closed_by=actor,closed_by_decision_id=p_next_decision_id where id=ep.id and closed_at is null returning * into ep;
 update public.guidance_focus_versions set is_current=false where episode_id=ep.id and is_current;
 return ep;
end $$;

revoke all on function public.open_guidance_loop(uuid,date,text,text,uuid) from public,anon;
revoke all on function public.set_guidance_focus(uuid,integer,text,text,uuid) from public,anon;
revoke all on function public.bind_guidance_focus(uuid,uuid,integer,date) from public,anon;
revoke all on function public.guidance_loop_snapshot(uuid) from public,anon;
revoke all on function public.record_guidance_review(uuid,uuid,integer,date,uuid,uuid,text,text,text,text,text,date,jsonb,text) from public,anon;
revoke all on function public.close_guidance_loop(uuid,uuid) from public,anon;
grant execute on function public.open_guidance_loop(uuid,date,text,text,uuid),public.set_guidance_focus(uuid,integer,text,text,uuid),
public.bind_guidance_focus(uuid,uuid,integer,date),public.guidance_loop_snapshot(uuid),
public.record_guidance_review(uuid,uuid,integer,date,uuid,uuid,text,text,text,text,text,date,jsonb,text),public.close_guidance_loop(uuid,uuid) to authenticated;
commit;
