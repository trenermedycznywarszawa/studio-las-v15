-- Local, unreleased v3.4 candidate. No activation of canonical3.3 or remote QA gates.
begin;
create table private.pwd_v34_candidate_config (singleton boolean primary key default true check(singleton), enabled boolean not null default false);
insert into private.pwd_v34_candidate_config values (true,false);
revoke all on private.pwd_v34_candidate_config from public,anon,authenticated;
create function private.pwd_v34_candidate_enabled() returns boolean language sql stable security definer set search_path=pg_catalog,private as $$ select coalesce((select enabled from private.pwd_v34_candidate_config where singleton),false) $$;
revoke all on function private.pwd_v34_candidate_enabled() from public,anon,authenticated;
-- Metadata and profile stay inside the client-only candidate boundary, never global profile autosave.
create table public.pwd_v34_candidate_state (
 assignment_id uuid primary key references public.questionnaire_assignments(id),
 client_id uuid not null references public.clients(id),
 profile_context jsonb not null default '{}' check(jsonb_typeof(profile_context)='object'),
 notice_version text, notice_sha256 text, notice_seen_at timestamptz,
 consent_active boolean not null default false, consent_granted_at timestamptz,
 withdrawn_at timestamptz,
 updated_at timestamptz not null default now()
);
create table public.pwd_v34_candidate_requests (
 assignment_id uuid not null references public.questionnaire_assignments(id),
 client_id uuid not null references public.clients(id),
 request_id uuid not null, actor_profile_id uuid not null references public.profiles(id), action text not null,
 payload_sha256 text not null, receipt jsonb not null, created_at timestamptz not null default now(),
 primary key(assignment_id,request_id)
);
alter table public.pwd_v34_candidate_state enable row level security;
alter table public.pwd_v34_candidate_requests enable row level security;
revoke all on public.pwd_v34_candidate_state,public.pwd_v34_candidate_requests from public,anon,authenticated;
grant select on public.pwd_v34_candidate_state to authenticated;
create policy pwd_v34_state_client_read on public.pwd_v34_candidate_state for select to authenticated using(private.is_client() and private.client_can_access_client(client_id));
-- Candidate source may be read by trainer only after submission, consent and gate checks.
create function private.pwd_v34_disclosure_allowed(p_assignment_id uuid) returns boolean language sql stable security definer set search_path=pg_catalog,public,private as $$
 select case when exists(select 1 from public.questionnaire_assignments qa join public.questionnaire_versions qv on qv.id=qa.version_id where qa.id=p_assignment_id and qv.definition->>'rendererKey'='pre_pwd_v34_candidate') then
  private.pwd_v34_candidate_enabled() and exists(select 1 from public.pwd_v34_candidate_state s join public.questionnaire_assignments qa on qa.id=s.assignment_id where s.assignment_id=p_assignment_id and s.consent_active and s.withdrawn_at is null and qa.status='submitted')
 else true end $$;
revoke all on function private.pwd_v34_disclosure_allowed(uuid) from public,anon,authenticated;
grant execute on function private.pwd_v34_disclosure_allowed(uuid) to authenticated;
create policy pwd_v34_response_disclosure on public.questionnaire_responses as restrictive for select to authenticated using(not private.is_trainer() or private.pwd_v34_disclosure_allowed(assignment_id));
create policy pwd_v34_state_trainer_read on public.pwd_v34_candidate_state for select to authenticated using(private.is_trainer() and private.trainer_mfa_satisfied() and private.trainer_can_access_client(client_id) and private.pwd_v34_disclosure_allowed(assignment_id));
insert into public.questionnaire_versions(template_id,version_code,definition,definition_sha256,released_at)
 select id,'3.4-candidate',$definition${"answerStates":["none","needs_discussion","unknown","declined"],"decisionContract":{"automaticDecision":false,"trainerAccountable":true},"draftContract":{"trainerVisible":false,"validatorVersion":"pre_pwd_v34_candidate_v1"},"legalStatus":"DRAFT_NOT_APPROVED","noticeSha256":"639dce656d89091ae0487befb9c55bf6117506a4f0404f5366d21e802d854c3b","noticeText":"DRAFT — robocza informacja, nie zatwierdzona klauzula prawna. Ankieta wspiera rozmowę o bezpieczeństwie, celu funkcjonalnym i codziennym kontekście. Po potwierdzeniu informacji i osobnej zgodzie odpowiedzi oraz opcjonalny profil zapisują się jako prywatny szkic; trener otrzyma je dopiero po świadomym przekazaniu. Wycofanie zgody blokuje dalsze udostępnianie i użycie zapisanych informacji do czasu odrębnego rozstrzygnięcia. Wycofanie nie oznacza automatycznego usunięcia. Podstawy prawne, retencja, dostawcy i pełna informacja wymagają decyzji właściciela oraz przeglądu RODO. Nie wpisuj danych innych osób, diagnoz ani dokumentacji, jeżeli nie są potrzebne do tej rozmowy.","noticeVersion":"pwd-v34-notice-draft-20261206","optionalAnswerIds":["safety_details","trainer_depth"],"profileContract":{"adultConfirmed":true,"emergencyContactEnabledDefault":false,"emergencyFields":["name","phone"]},"releaseState":"candidate","rendererKey":"pre_pwd_v34_candidate","requiredAnswerIds":["safety_current","safety_restrictions","functional_goal","life_context"],"submissionContract":{"requiresConsciousTransfer":true,"validatorVersion":"pre_pwd_v34_candidate_v1"},"versionCode":"3.4-candidate"}$definition$::jsonb,'872db1b32ac918ded9b88886cd9cfe3e495dc52d865f2dbe8ef76b6558c03446',null from public.questionnaire_templates where template_key='pre_pwd_first_visit';

create function private.pwd_v34_validation(p_answers jsonb,p_profile jsonb,p_complete boolean) returns jsonb language plpgsql immutable set search_path=pg_catalog as $$
declare k text; v jsonb; missing text[]:=array[]::text[]; invalid text[]:=array[]::text[];
begin
 if jsonb_typeof(p_answers) is distinct from 'object' or jsonb_typeof(p_profile) is distinct from 'object' or octet_length(p_answers::text)+octet_length(p_profile::text)>16384 then return jsonb_build_object('valid',false,'missing','[]'::jsonb,'invalid',jsonb_build_array('__payload__')); end if;
 for k,v in select * from jsonb_each(p_answers) loop
  if k not in ('safety_current','safety_restrictions','functional_goal','life_context','safety_details','trainer_depth') or jsonb_typeof(v)<>'string' or length(v#>>'{}')>2000 then invalid:=array_append(invalid,k);
  elsif k in ('safety_current','safety_restrictions') and (v#>>'{}') not in ('none','needs_discussion','unknown','declined') then invalid:=array_append(invalid,k); end if;
 end loop;
 for k,v in select * from jsonb_each(p_profile) loop
  if k not in ('adultConfirmed','emergencyContactEnabled','emergencyContact') then invalid:=array_append(invalid,k);
  elsif k in ('adultConfirmed','emergencyContactEnabled') and jsonb_typeof(v)<>'boolean' then invalid:=array_append(invalid,k);
  elsif k='emergencyContact' then
   if jsonb_typeof(v)<>'object' then invalid:=array_append(invalid,k);
   elsif exists(select 1 from jsonb_each(v) e where e.key not in ('name','phone') or jsonb_typeof(e.value)<>'string' or length(e.value#>>'{}')>160) then invalid:=array_append(invalid,k);
   elsif p_profile->'emergencyContactEnabled' is distinct from 'true'::jsonb and exists(select 1 from jsonb_each_text(v) e where e.value<>'') then invalid:=array_append(invalid,k); end if;
  end if;
 end loop;
 if p_complete then
  foreach k in array array['safety_current','safety_restrictions','functional_goal','life_context'] loop if nullif(btrim(p_answers->>k),'') is null then missing:=array_append(missing,k); end if; end loop;
  if p_profile->'adultConfirmed' is distinct from 'true'::jsonb then missing:=array_append(missing,'adultConfirmed'); end if;
 end if;
 return jsonb_build_object('valid',cardinality(invalid)=0 and cardinality(missing)=0,'invalid',to_jsonb(invalid),'missing',to_jsonb(missing));
end $$;
revoke all on function private.pwd_v34_validation(jsonb,jsonb,boolean) from public,anon,authenticated;

create function public.pwd_v34_client_snapshot(p_assignment_id uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare result jsonb;
begin
 if auth.uid() is null or not private.is_client() or not private.pwd_v34_candidate_enabled() then raise exception 'candidate unavailable' using errcode='42501'; end if;
 select jsonb_build_object('assignmentId',qa.id,'versionId',qv.id,'versionCode',qv.version_code,'rendererKey','pre_pwd_v34_candidate','status',qa.status,
 'draftEnabled',true,'submissionEnabled',true,'definitionSha256',qv.definition_sha256,
 'noticeVersion',qv.definition->>'noticeVersion','noticeSha256',qv.definition->>'noticeSha256','noticeText',qv.definition->>'noticeText',
 'noticeAcknowledged',s.notice_seen_at is not null,'healthConsentActive',coalesce(s.consent_active,false),'withdrawnAt',s.withdrawn_at,
 'answers',coalesce(qr.answers,'{}'::jsonb),'profileContext',coalesce(s.profile_context,'{}'::jsonb),'revision',coalesce(qr.revision,0),
 'savedAt',qr.updated_at,'submittedAt',qr.submitted_at)
 into result from public.questionnaire_assignments qa join public.questionnaire_versions qv on qv.id=qa.version_id
 left join public.questionnaire_responses qr on qr.assignment_id=qa.id left join public.pwd_v34_candidate_state s on s.assignment_id=qa.id
 where qa.id=p_assignment_id and qv.definition->>'rendererKey'='pre_pwd_v34_candidate' and qa.status<>'cancelled' and private.client_can_access_client(qa.client_id);
 if result is null then raise exception 'candidate assignment unavailable' using errcode='42501'; end if;
 return result;
end $$;
revoke all on function public.pwd_v34_client_snapshot(uuid) from public,anon,authenticated;
grant execute on function public.pwd_v34_client_snapshot(uuid) to authenticated;

create function public.assign_pwd_v34_candidate(p_client_id uuid) returns uuid language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare v_version_id uuid; assignment_id uuid;
begin
 if auth.uid() is null or not private.pwd_v34_candidate_enabled() or not private.is_trainer() or not private.trainer_mfa_satisfied() or not private.trainer_owns_client(p_client_id) then raise exception 'candidate assignment denied' using errcode='42501'; end if;
 select id into v_version_id from public.questionnaire_versions where version_code='3.4-candidate' and definition->>'rendererKey'='pre_pwd_v34_candidate' and released_at is null;
 if v_version_id is null then raise exception 'candidate definition missing' using errcode='42501'; end if;
 select id into assignment_id from public.questionnaire_assignments where client_id=p_client_id and questionnaire_assignments.version_id=v_version_id and status in('assigned','in_progress');
 if assignment_id is null then insert into public.questionnaire_assignments(client_id,version_id,assigned_by_profile_id) values(p_client_id,v_version_id,private.current_profile_id()) returning id into assignment_id; end if;
 return assignment_id;
end $$;
revoke all on function public.assign_pwd_v34_candidate(uuid) from public,anon,authenticated;
grant execute on function public.assign_pwd_v34_candidate(uuid) to authenticated;

create function public.pwd_v34_command(p_assignment_id uuid,p_action text,p_payload jsonb,p_expected_revision integer,p_request_id uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare a public.questionnaire_assignments%rowtype; r public.questionnaire_responses%rowtype; s public.pwd_v34_candidate_state%rowtype; old_request public.pwd_v34_candidate_requests%rowtype; d jsonb; validation jsonb; receipt jsonb; payload_hash text; current_revision integer;
begin
 if auth.uid() is null or not private.is_client() or not private.pwd_v34_candidate_enabled() then raise exception 'candidate unavailable' using errcode='42501'; end if;
 if p_request_id is null or p_expected_revision is null or p_expected_revision<0 or jsonb_typeof(p_payload) is distinct from 'object' or p_action not in('notice','grant','save','submit','withdraw') then raise exception 'invalid candidate command' using errcode='22023'; end if;
 select * into a from public.questionnaire_assignments where id=p_assignment_id for update;
 if a.id is null or a.status='cancelled' then raise exception 'candidate assignment unavailable' using errcode='42501'; end if;
 -- A withdrawal retry may return only the existing minimal receipt to the exact original account.
 select * into old_request from public.pwd_v34_candidate_requests where assignment_id=a.id and request_id=p_request_id;
 payload_hash:=encode(sha256(convert_to(jsonb_build_object('action',p_action,'payload',p_payload,'revision',p_expected_revision)::text,'UTF8')),'hex');
 if old_request.request_id is not null and old_request.actor_profile_id=private.current_profile_id() and p_action='withdraw' and exists(select 1 from public.client_users cu where cu.client_id=a.client_id and cu.user_id=private.current_profile_id()) then
  if old_request.payload_sha256<>payload_hash then raise exception 'idempotency key payload mismatch' using errcode='22023'; end if;
  return old_request.receipt;
 end if;
 if not private.client_can_access_client(a.client_id) then raise exception 'candidate access denied' using errcode='42501'; end if;
 select definition into d from public.questionnaire_versions where id=a.version_id and definition->>'rendererKey'='pre_pwd_v34_candidate';
 if d is null then raise exception 'wrong questionnaire version' using errcode='42501'; end if;
 if old_request.request_id is not null then
  if old_request.actor_profile_id is distinct from private.current_profile_id() then raise exception 'request actor mismatch' using errcode='42501'; end if;
  if old_request.payload_sha256<>payload_hash then raise exception 'idempotency key payload mismatch' using errcode='22023'; end if;
  -- Do not replay saved personal payloads, only current revision/status metadata.
  return old_request.receipt;
 end if;
 insert into public.pwd_v34_candidate_state(assignment_id,client_id) values(a.id,a.client_id) on conflict do nothing;
 select * into s from public.pwd_v34_candidate_state where assignment_id=a.id for update;
 select * into r from public.questionnaire_responses where assignment_id=a.id for update;
 current_revision:=coalesce(r.revision,0);
 if s.withdrawn_at is not null then raise exception 'withdrawn candidate requires separate review' using errcode='42501'; end if;
 if p_action in('notice','grant') then
  if a.status='submitted' then raise exception 'submitted notice immutable' using errcode='42501'; end if;
  if p_payload->>'noticeVersion' is distinct from d->>'noticeVersion' or p_payload->>'noticeSha256' is distinct from d->>'noticeSha256' then raise exception 'exact notice version/hash required' using errcode='22023'; end if;
  if p_action='notice' then update public.pwd_v34_candidate_state set notice_version=d->>'noticeVersion',notice_sha256=d->>'noticeSha256',notice_seen_at=coalesce(notice_seen_at,clock_timestamp()) where assignment_id=a.id;
  else
   if s.notice_seen_at is null or s.notice_sha256 is distinct from d->>'noticeSha256' or p_payload->'accepted' is distinct from 'true'::jsonb then raise exception 'notice and explicit grant required before save' using errcode='42501'; end if;
   update public.pwd_v34_candidate_state set consent_active=true,consent_granted_at=clock_timestamp() where assignment_id=a.id;
  end if;
 elsif p_action='withdraw' then
  update public.pwd_v34_candidate_state set consent_active=false,withdrawn_at=clock_timestamp(),updated_at=clock_timestamp() where assignment_id=a.id;
  -- One client-wide privacy restriction also blocks historical derivatives and legacy definer RPCs.
  perform private.privacy_restrict_for_withdrawal(a.client_id);
 else
  if not s.consent_active or s.notice_seen_at is null or s.notice_sha256 is distinct from d->>'noticeSha256' then raise exception 'active candidate consent and exact notice required' using errcode='42501'; end if;
  if a.status='submitted' then raise exception 'submitted response immutable' using errcode='42501'; end if;
  if current_revision<>p_expected_revision then return jsonb_build_object('conflict',true,'currentRevision',current_revision,'status',a.status); end if;
  if p_action='save' then
   if exists(select 1 from jsonb_object_keys(p_payload) k where k not in('answers','profileContext')) then raise exception 'unexpected save fields' using errcode='22023'; end if;
   validation:=private.pwd_v34_validation(p_payload->'answers',p_payload->'profileContext',false);
   if not (validation->>'valid')::boolean then return validation||jsonb_build_object('validationFailed',true); end if;
   insert into public.questionnaire_responses(assignment_id,client_id,version_id,answers,revision) values(a.id,a.client_id,a.version_id,p_payload->'answers',1)
    on conflict(assignment_id) do update set answers=excluded.answers,revision=questionnaire_responses.revision+1,updated_at=clock_timestamp() returning * into r;
   update public.pwd_v34_candidate_state set profile_context=p_payload->'profileContext',updated_at=clock_timestamp() where assignment_id=a.id;
   update public.questionnaire_assignments set status='in_progress',started_at=coalesce(started_at,clock_timestamp()) where id=a.id returning * into a;
  else
   if p_payload->'confirmTransfer' is distinct from 'true'::jsonb then raise exception 'conscious transfer required' using errcode='22023'; end if;
   validation:=private.pwd_v34_validation(coalesce(r.answers,'{}'::jsonb),s.profile_context,true);
   if not (validation->>'valid')::boolean then return validation||jsonb_build_object('validationFailed',true); end if;
   update public.questionnaire_responses set submitted_at=clock_timestamp(),revision=revision+1 where assignment_id=a.id returning * into r;
   update public.questionnaire_assignments set status='submitted',submitted_at=r.submitted_at where id=a.id returning * into a;
  end if;
 end if;
 receipt:=jsonb_build_object('assignmentId',a.id,'action',p_action,'requestId',p_request_id,'revision',coalesce(r.revision,0),'status',a.status,'withdrawn',p_action='withdraw','conflict',false);
 insert into public.pwd_v34_candidate_requests(assignment_id,client_id,request_id,actor_profile_id,action,payload_sha256,receipt) values(a.id,a.client_id,p_request_id,private.current_profile_id(),p_action,payload_hash,receipt);
 return receipt;
end $$;
revoke all on function public.pwd_v34_command(uuid,text,jsonb,integer,uuid) from public,anon,authenticated;
grant execute on function public.pwd_v34_command(uuid,text,jsonb,integer,uuid) to authenticated;

-- Preserve historical implementations, make legacy autosave and withdrawal explicitly refuse candidate IDs.
alter function public.save_client_questionnaire_profile_context(uuid,smallint,text,text,text) set schema private;
alter function private.save_client_questionnaire_profile_context(uuid,smallint,text,text,text) rename to save_profile_context_pre_v34;
revoke all on function private.save_profile_context_pre_v34(uuid,smallint,text,text,text) from public,anon,authenticated;
create function public.save_client_questionnaire_profile_context(p_assignment_id uuid,p_age_observation smallint,p_emergency_contact_name text,p_emergency_contact_phone text,p_emergency_contact_relation text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
begin
 if exists(select 1 from public.questionnaire_assignments qa join public.questionnaire_versions qv on qv.id=qa.version_id where qa.id=p_assignment_id and qv.definition->>'rendererKey'='pre_pwd_v34_candidate') then raise exception 'candidate profile must remain inside private draft' using errcode='42501'; end if;
 return private.save_profile_context_pre_v34(p_assignment_id,p_age_observation,p_emergency_contact_name,p_emergency_contact_phone,p_emergency_contact_relation);
end $$;
revoke all on function public.save_client_questionnaire_profile_context(uuid,smallint,text,text,text) from public,anon,authenticated;
grant execute on function public.save_client_questionnaire_profile_context(uuid,smallint,text,text,text) to authenticated;

alter function public.client_questionnaire_response_snapshot(uuid) set schema private;
alter function private.client_questionnaire_response_snapshot(uuid) rename to questionnaire_snapshot_pre_v34;
revoke all on function private.questionnaire_snapshot_pre_v34(uuid) from public,anon,authenticated;
create function public.client_questionnaire_response_snapshot(p_assignment_id uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public,private as $$
begin
 if exists(select 1 from public.questionnaire_assignments qa join public.questionnaire_versions qv on qv.id=qa.version_id where qa.id=p_assignment_id and qv.definition->>'rendererKey'='pre_pwd_v34_candidate') then return public.pwd_v34_client_snapshot(p_assignment_id); end if;
 return private.questionnaire_snapshot_pre_v34(p_assignment_id);
end $$;
-- Historical snapshot is invoker-scoped; grant only this private read function, no write aliases.
grant execute on function private.questionnaire_snapshot_pre_v34(uuid) to authenticated;
revoke all on function public.client_questionnaire_response_snapshot(uuid) from public,anon,authenticated;
grant execute on function public.client_questionnaire_response_snapshot(uuid) to authenticated;

create or replace function public.client_questionnaire_assignments() returns jsonb language sql stable security invoker set search_path=pg_catalog,public,private as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',qa.id,'templateKey',qt.template_key,'title',qt.title,'versionCode',qv.version_code,'rendererKey',qv.definition->>'rendererKey','canOpen',
 case when qv.definition->>'rendererKey'='pre_pwd_v34_candidate' then private.pwd_v34_candidate_enabled() else coalesce(qv.definition->>'rendererKey','')='pre_pwd_v31' and coalesce(qv.definition->'draftContract'->>'validatorVersion','')='pre_pwd_v31_v1' end,
 'status',qa.status,'assignedAt',qa.assigned_at,'startedAt',qa.started_at,'submittedAt',qa.submitted_at) order by qa.assigned_at desc,qa.id desc),'[]'::jsonb)
 from public.questionnaire_assignments qa join public.questionnaire_versions qv on qv.id=qa.version_id join public.questionnaire_templates qt on qt.id=qv.template_id
 where private.is_client() and qa.status<>'cancelled' and private.client_can_access_client(qa.client_id);
$$;
-- The gate function exposes a boolean only, not a way to change configuration.
grant execute on function private.pwd_v34_candidate_enabled() to authenticated;

create or replace function public.trainer_questionnaire_submissions(p_client_id uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog,public,private as $$
 select case when not private.is_trainer() or not private.trainer_mfa_satisfied() or not private.trainer_can_access_client(p_client_id) then '[]'::jsonb else coalesce((
 select jsonb_agg(jsonb_build_object('assignmentId',qa.id,'templateKey',qt.template_key,'title',qt.title,'versionCode',qv.version_code,'definitionSha256',qv.definition_sha256,'rendererKey',qv.definition->>'rendererKey','goalSnapshot',qa.goal_snapshot,'submittedAt',qa.submitted_at,'status',qa.status,'answers',qr.answers,'revision',qr.revision,'profileContext',s.profile_context,'ageObservation',cpd.age_observation,'ageObservedAt',cpd.age_observed_at) order by qa.submitted_at desc,qa.id desc)
 from public.questionnaire_assignments qa join public.questionnaire_versions qv on qv.id=qa.version_id join public.questionnaire_templates qt on qt.id=qv.template_id
 join public.questionnaire_responses qr on qr.assignment_id=qa.id and qr.client_id=qa.client_id and qr.version_id=qa.version_id
 left join public.client_profile_details cpd on cpd.client_id=qa.client_id left join public.pwd_v34_candidate_state s on s.assignment_id=qa.id
 where qa.client_id=p_client_id and qa.status='submitted' and qa.submitted_at is not null and qr.submitted_at is not null and private.pwd_v34_disclosure_allowed(qa.id)), '[]'::jsonb) end;
$$;
commit;
