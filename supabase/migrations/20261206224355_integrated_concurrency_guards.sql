-- Unreleased integrated candidate. Existing roles, gates and domain outcomes remain.
begin;
-- Auth integration precedes the new Review tables: apply its same additional deny.
do $$ declare t text;begin
 foreach t in array array['guidance_loop_episodes','guidance_focus_versions','guidance_loop_reviews'] loop
  execute format('create policy studio_las_live_session on public.%I as restrictive for all to authenticated using (private.auth_session_present()) with check (private.auth_session_present())',t);
 end loop;
end $$;

-- A Review must serialize with every writer of its server-defined context.
-- This takes no decision, grants no access, and discloses no data. Existing RLS/RPC
-- authorization remains mandatory. Gate false preserves the historical path.
create function private.serialize_review_context_write() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare client uuid;old_client uuid;new_client uuid;begin
 if private.review_loop_candidate_ready() then
  if tg_op in('UPDATE','DELETE') then old_client:=old.client_id;end if;
  if tg_op in('UPDATE','INSERT') then new_client:=new.client_id;end if;
  for client in select distinct x from unnest(array[old_client,new_client]) x where x is not null order by x loop
   if exists(select 1 from public.guidance_loop_episodes e where e.client_id=client) then
    perform 1 from public.clients where id=client for update;
   end if;
  end loop;
 end if;
 if tg_op='DELETE' then return old;else return new;end if;
end $$;
revoke all on function private.serialize_review_context_write() from public,anon,authenticated;
do $$ declare t text;begin
 foreach t in array array['sessions','training_load_observations','pre_session_checks','guidance_events',
 'trainer_signal_reviews','guidance_training_executions','guidance_training_checkpoints',
 'guidance_training_decisions','home_plans','home_plan_items','guidance_focus_versions',
 'guidance_loop_episodes','guidance_loop_reviews','assessment_results','body_measurements',
 'questionnaire_assignments','questionnaire_responses','client_profile_details','pwd_v34_candidate_state'] loop
  execute format('create trigger aa_serialize_review_context before insert or update or delete on public.%I for each row execute function private.serialize_review_context_write()',t);
 end loop;
end $$;

create or replace function private.loop_next_episode_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare ep public.guidance_loop_episodes%rowtype;begin
 if private.review_loop_candidate_ready() then
  perform 1 from public.clients where id=new.client_id for update;
  perform private.review_loop_actor(new.client_id);
  select * into ep from public.guidance_loop_episodes where client_id=new.client_id and closed_at is null;
  if ep.id is not null and (new.loop_review_id is null or not exists(
   select 1 from public.guidance_loop_reviews r join public.guidance_focus_versions f on f.id=r.focus_version_id
   where r.id=new.loop_review_id and r.client_id=new.client_id and r.episode_id=ep.id and r.anchor_week=12 and f.is_current
  )) then raise exception 'exact current episode/focus week12 Review required' using errcode='23514';end if;
 end if;
 return new;
end $$;
revoke all on function private.loop_next_episode_guard() from public,anon,authenticated;

-- Canonical prior decisions also include exact NextEpisode history.
create or replace function private.loop_review_context(p_client_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare t text;rows jsonb;manifest jsonb:='{}';submitted jsonb;
begin
 foreach t in array array['sessions','training_load_observations','pre_session_checks','guidance_events',
 'trainer_signal_reviews','guidance_training_attention_sources','guidance_training_executions',
 'guidance_training_checkpoints','guidance_training_decisions','home_plans','home_plan_items',
 'guidance_focus_versions','guidance_loop_episodes','guidance_loop_reviews','client_cycle_decisions','assessment_results','body_measurements'] loop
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

-- Preserve deliberate withdrawal; only normalize client -> release lock ordering.
create or replace function public.withdraw_home_plan_guidance(p_home_plan_id uuid)
returns public.home_plans language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype;begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'guidance unavailable' using errcode='P0002';end if;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 perform 1 from public.clients where id=p.client_id for update;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null for update;
 if p.status<>'active' then raise exception 'only active guidance can be withdrawn' using errcode='23514';end if;
 update public.home_plans set status='archived',withdrawn_at=now(),withdrawn_by=private.current_profile_id(),
 withdrawal_reason='Trainer deliberately withdrew current guidance' where id=p.id returning * into p;
 return p;
end $$;

-- Same exact active release is safe to retry after a lost publication receipt.
-- The original publisher is private, not an alternative exposed RPC/bypass.
alter function public.publish_home_plan_guidance(uuid) set schema private;
alter function private.publish_home_plan_guidance(uuid) rename to publish_guidance_before_concurrency;
revoke all on function private.publish_guidance_before_concurrency(uuid) from public,anon,authenticated;
create function public.publish_home_plan_guidance(p_home_plan_id uuid) returns public.home_plans
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype;begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'guidance unavailable' using errcode='P0002';end if;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 perform 1 from public.clients where id=p.client_id for update;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null for update;
 if p.published_at is not null then
  if private.guidance_plan_currently_qualified(p) then return p;end if;
  raise exception 'published historical or unqualified release cannot be republished' using errcode='23514';
 end if;
 return private.publish_guidance_before_concurrency(p.id);
end $$;
revoke all on function public.publish_home_plan_guidance(uuid),public.withdraw_home_plan_guidance(uuid) from public,anon;
grant execute on function public.publish_home_plan_guidance(uuid),public.withdraw_home_plan_guidance(uuid) to authenticated;
commit;
