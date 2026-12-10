-- LOCAL UNRELEASED CANDIDATE. No production authorization or retention policy.
-- Architecture13 / R09-R14 / I06: operational inventory and controlled app DB cleanup.
begin;
create function private.privacy_lifecycle_candidate_ready() returns boolean language sql stable
security invoker set search_path=pg_catalog as $$ select false $$;
revoke all on function private.privacy_lifecycle_candidate_ready() from public,anon,authenticated;

create table private.privacy_client_restrictions(
 client_id uuid primary key, owner_trainer_id uuid not null, reason_code text not null
 check(reason_code in ('withdrawal','request','incident','review')),
 restricted_at timestamptz not null default transaction_timestamp());
create table private.privacy_lifecycle_operations(
 request_id uuid primary key, client_id uuid not null, actor_id uuid not null,
 action text not null check(action in ('export','restrict','erasure_plan')),
 reference_code text not null check(reference_code ~ '^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,119}$'),
 manifest_hash text, inventory jsonb, authorized_by uuid, authorization_ref text,
 authorized_at timestamptz, erased_at timestamptz, created_at timestamptz not null default transaction_timestamp());
alter table private.privacy_client_restrictions enable row level security;
alter table private.privacy_lifecycle_operations enable row level security;
revoke all on private.privacy_client_restrictions,private.privacy_lifecycle_operations from public,anon,authenticated;
-- No contact details, health payloads, notes, or exported contents in receipts.
comment on table private.privacy_lifecycle_operations is 'Minimal pseudonymous operational evidence; no retention duration selected. Not a complete-erasure receipt. Request identity/delivery and qualified authority are verified outside SQL.';

create function private.privacy_client_restricted(p_client_id uuid) returns boolean language sql stable
security definer set search_path=pg_catalog,private as $$
 select exists(select 1 from private.privacy_client_restrictions where client_id=p_client_id)
$$;
revoke all on function private.privacy_client_restricted(uuid) from public,anon;
grant execute on function private.privacy_client_restricted(uuid) to authenticated;

-- Preserve existing role/ownership predicates; restriction is an additional deny.
create or replace function private.trainer_owns_client(p_client_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select not private.privacy_client_restricted(p_client_id) and exists(select 1 from public.clients c
 where private.is_trainer() and c.id=p_client_id and c.owner_trainer_id=private.current_profile_id() and c.deleted_at is null)
$$;
create or replace function private.trainer_can_access_client(p_client_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select not private.privacy_client_restricted(p_client_id) and exists(select 1 from public.clients c
 where private.is_trainer() and c.id=p_client_id and c.deleted_at is null and
 (c.owner_trainer_id=private.current_profile_id() or exists(select 1 from public.client_trainers ct where ct.client_id=c.id and ct.trainer_id=private.current_profile_id())))
$$;
create or replace function private.client_can_access_client(p_client_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select not private.privacy_client_restricted(p_client_id) and exists(select 1 from public.client_users cu join public.clients c on c.id=cu.client_id
 where private.is_client() and cu.client_id=p_client_id and cu.user_id=private.current_profile_id() and cu.status='active' and c.status='active' and c.deleted_at is null)
$$;

-- Converted inquiry source histories are part of the same access boundary.
create or replace function private.trainer_owns_inquiry(p_inquiry_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select exists(select 1 from public.inquiries i where auth.uid() is not null and private.is_trainer()
 and i.id=p_inquiry_id and i.owner_trainer_id=private.current_profile_id()
 and (i.converted_client_id is null or not private.privacy_client_restricted(i.converted_client_id)))
$$;

-- PWD withdrawal invokes this internal helper from its own authenticated command.
-- Access closure is not Auth session revocation and is not erasure.
create function private.privacy_restrict_for_withdrawal(p_client_id uuid) returns void language plpgsql
security invoker set search_path=pg_catalog,public,private as $$
begin
 insert into private.privacy_client_restrictions(client_id,owner_trainer_id,reason_code)
 select id,owner_trainer_id,'withdrawal' from public.clients where id=p_client_id
 on conflict(client_id) do nothing;
 update public.clients set status='archived' where id=p_client_id;
 update public.client_users set status='revoked' where client_id=p_client_id and status='active';
end $$;
revoke all on function private.privacy_restrict_for_withdrawal(uuid) from public,anon,authenticated;

create function private.privacy_require_owner(p_client_id uuid) returns uuid language plpgsql stable
security invoker set search_path=pg_catalog,public,private as $$
declare actor uuid:=private.current_profile_id();
begin
 if auth.uid() is null or not private.is_trainer() or coalesce(auth.jwt()->>'aal','')<>'aal2'
 or not exists(select 1 from public.clients where id=p_client_id and owner_trainer_id=actor)
 then raise exception 'owner trainer AAL2 required' using errcode='42501';end if;
 if not private.privacy_lifecycle_candidate_ready() then raise exception 'local privacy lifecycle candidate closed' using errcode='55000';end if;
 return actor;
end $$;
revoke all on function private.privacy_require_owner(uuid) from public,anon,authenticated;

-- Explicit supported application inventory. New client-scoped tables fail closed.
create table private.privacy_lifecycle_inventory(
 table_name text primary key, predicate_sql text not null, erase_order integer not null,
 exportable boolean not null default true);
alter table private.privacy_lifecycle_inventory enable row level security;
revoke all on private.privacy_lifecycle_inventory from public,anon,authenticated;
insert into private.privacy_lifecycle_inventory values ('pwd_v34_candidate_requests','r.client_id=$1',5,true);
insert into private.privacy_lifecycle_inventory values ('pwd_v34_candidate_state','r.client_id=$1',6,true);
insert into private.privacy_lifecycle_inventory values ('guidance_training_decisions','r.client_id=$1',10,true);
insert into private.privacy_lifecycle_inventory values ('guidance_training_checkpoints','r.client_id=$1',11,true);
insert into private.privacy_lifecycle_inventory values ('guidance_training_executions','r.client_id=$1',12,true);
insert into private.privacy_lifecycle_inventory values ('guidance_observation_notes','r.observation_id in (select id from public.guidance_events where client_id=$1)',15,true);
insert into private.privacy_lifecycle_inventory values ('questionnaire_privacy_events','r.client_id=$1',20,true);
insert into private.privacy_lifecycle_inventory values ('questionnaire_responses','r.client_id=$1',21,true);
insert into private.privacy_lifecycle_inventory values ('questionnaire_assignments','r.client_id=$1',22,true);
insert into private.privacy_lifecycle_inventory values ('inquiry_decisions','r.inquiry_id in (select id from public.inquiries where converted_client_id=$1)',25,true);
insert into private.privacy_lifecycle_inventory values ('inquiries','r.converted_client_id=$1',26,true);
insert into private.privacy_lifecycle_inventory values ('guidance_events','r.client_id=$1',30,true);
insert into private.privacy_lifecycle_inventory values ('guidance_pilot_feedback','r.pilot_id in (select id from public.guidance_pilots where client_id=$1)',31,true);
insert into private.privacy_lifecycle_inventory values ('guidance_pilots','r.client_id=$1',32,true);
insert into private.privacy_lifecycle_inventory values ('home_plan_items','r.client_id=$1',40,true);
insert into private.privacy_lifecycle_inventory values ('home_plans','r.client_id=$1',41,true);
insert into private.privacy_lifecycle_inventory values ('reports','r.client_id=$1',42,true);
insert into private.privacy_lifecycle_inventory values ('client_cycle_decisions','r.client_id=$1',43,true);
insert into private.privacy_lifecycle_inventory values ('trainer_signal_reviews','r.client_id=$1',44,true);
insert into private.privacy_lifecycle_inventory values ('body_measurements','r.client_id=$1',50,true);
insert into private.privacy_lifecycle_inventory values ('training_load_observations','r.client_id=$1',51,true);
insert into private.privacy_lifecycle_inventory values ('assessment_results','r.client_id=$1',52,true);
insert into private.privacy_lifecycle_inventory values ('client_documents','r.client_id=$1',53,true);
insert into private.privacy_lifecycle_inventory values ('client_checkins','r.client_id=$1',54,true);
insert into private.privacy_lifecycle_inventory values ('pre_session_checks','r.client_id=$1',55,true);
insert into private.privacy_lifecycle_inventory values ('post_session_observations','r.client_id=$1',56,true);
insert into private.privacy_lifecycle_inventory values ('sessions','r.client_id=$1',60,true);
insert into private.privacy_lifecycle_inventory values ('client_intakes','r.client_id=$1',61,true);
insert into private.privacy_lifecycle_inventory values ('client_tasks','r.client_id=$1',62,true);
insert into private.privacy_lifecycle_inventory values ('client_profile_details','r.client_id=$1',63,true);
insert into private.privacy_lifecycle_inventory values ('legacy_import_records','r.client_id=$1',64,true);
insert into private.privacy_lifecycle_inventory values ('client_access_credentials','r.client_id=$1',70,false);
insert into private.privacy_lifecycle_inventory values ('client_trainers','r.client_id=$1',71,true);
insert into private.privacy_lifecycle_inventory values ('client_users','r.client_id=$1',72,true);
insert into private.privacy_lifecycle_inventory values ('clients','r.id=$1',99,true);

create function private.privacy_assert_inventory() returns void language plpgsql security invoker
set search_path=pg_catalog,public,private as $$
declare unknown_tables text;
begin
 select string_agg(c.relname,', ' order by c.relname) into unknown_tables
 from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r' and c.relname<>'security_audit_events'
 and exists(select 1 from pg_attribute a where a.attrelid=c.oid and a.attname in ('client_id','converted_client_id') and not a.attisdropped)
 and not exists(select 1 from private.privacy_lifecycle_inventory i where i.table_name=c.relname);
 if unknown_tables is not null then raise exception 'unreviewed lifecycle inventory: %',unknown_tables using errcode='55000';end if;
 -- Also reject newly added dependent relations: silently cascading unknown data is unsafe.
 select string_agg(distinct child.relname,', ') into unknown_tables from pg_constraint fk
 join pg_class child on child.oid=fk.conrelid join pg_namespace ns on ns.oid=child.relnamespace
 join pg_class parent on parent.oid=fk.confrelid
 join private.privacy_lifecycle_inventory i on i.table_name=parent.relname
 where fk.contype='f' and ns.nspname in ('public','private')
 and not exists(select 1 from private.privacy_lifecycle_inventory j where j.table_name=child.relname);
 if unknown_tables is not null then raise exception 'unreviewed lifecycle dependency: %',unknown_tables using errcode='55000';end if;
end $$;
revoke all on function private.privacy_assert_inventory() from public,anon,authenticated;

create function private.privacy_snapshot(p_client_id uuid,p_export boolean) returns jsonb language plpgsql
security invoker set search_path=pg_catalog,public,private as $$
declare i record; rows jsonb; result jsonb:='{}';
begin
 perform private.privacy_assert_inventory();
 for i in select * from private.privacy_lifecycle_inventory order by table_name loop
  if to_regclass('public.'||i.table_name) is not null then execute format('lock table public.%I in share mode',i.table_name);end if;
 end loop;
 for i in select * from private.privacy_lifecycle_inventory order by table_name loop
  if to_regclass('public.'||i.table_name) is null then continue;end if;
  execute format('select coalesce(jsonb_agg(to_jsonb(r) order by to_jsonb(r)::text),''[]''::jsonb) from public.%I r where %s',i.table_name,i.predicate_sql) into rows using p_client_id;
  if p_export then
   -- Never export legacy credential hashes. This is an operator package: trainer-only
   -- content is deliberately labelled; no automatic delivery/publication to the person.
   if i.exportable then result:=result||jsonb_build_object(i.table_name,rows);end if;
  else result:=result||jsonb_build_object(i.table_name,jsonb_build_object('count',jsonb_array_length(rows),'sha256',encode(sha256(convert_to(rows::text,'UTF8')),'hex')));end if;
 end loop;
 return result;
end $$;
revoke all on function private.privacy_snapshot(uuid,boolean) from public,anon,authenticated;

create function public.privacy_export_client(p_client_id uuid,p_request_id uuid,p_verification_ref text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; records jsonb; inv jsonb; manifest text; h text; prior private.privacy_lifecycle_operations%rowtype;
begin
 actor:=private.privacy_require_owner(p_client_id);
 if p_request_id is null or p_verification_ref is null or p_verification_ref !~ '^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,119}$' then raise exception 'verified request reference required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('privacy/'||p_request_id::text,0));
 records:=private.privacy_snapshot(p_client_id,true);
 select coalesce(jsonb_object_agg(key,jsonb_build_object('count',jsonb_array_length(value),'sha256',encode(sha256(convert_to(value::text,'UTF8')),'hex'))),'{}'::jsonb) into inv from jsonb_each(records);
 manifest:=jsonb_build_object('version','studio-las-operational-export/1','clientId',p_client_id,'inventory',inv,'recordHashEncoding','UTF-8 PostgreSQL jsonb::text; ordered row arrays')::text;
 h:=encode(sha256(convert_to(manifest,'UTF8')),'hex');
 select * into prior from private.privacy_lifecycle_operations where request_id=p_request_id;
 if found then
  if prior.client_id<>p_client_id or prior.actor_id<>actor or prior.action<>'export' or prior.reference_code<>p_verification_ref or prior.manifest_hash<>h then raise exception 'export request conflict; use a new verified request' using errcode='40001';end if;
 else insert into private.privacy_lifecycle_operations(request_id,client_id,actor_id,action,reference_code,manifest_hash) values(p_request_id,p_client_id,actor,'export',p_verification_ref,h);end if;
 return jsonb_build_object('version','studio-las-operational-export/1','clientId',p_client_id,'manifest_sha256',h,'manifest_utf8',manifest,'scope','owner-operational-includes-trainer-private-not-automatic-DSAR-delivery','records',records,
 'excluded',jsonb_build_array('credential hashes','Auth users and sessions','Storage object bytes and versions','external providers','backups','unlinked inquiries and offline copies','audit metadata'));
end $$;

create function public.privacy_restrict_client(p_client_id uuid,p_request_id uuid,p_reason_code text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; prior private.privacy_lifecycle_operations%rowtype;
begin
 actor:=private.privacy_require_owner(p_client_id);
 if p_request_id is null or p_reason_code is null or p_reason_code not in ('withdrawal','request','incident','review') then raise exception 'restriction request and reason code required' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('privacy/'||p_request_id::text,0));
 select * into prior from private.privacy_lifecycle_operations where request_id=p_request_id;
 if found and (prior.client_id<>p_client_id or prior.actor_id<>actor or prior.action<>'restrict' or prior.reference_code<>p_reason_code) then raise exception 'restriction request conflict' using errcode='40001';end if;
 perform private.privacy_restrict_for_withdrawal(p_client_id);
 update private.privacy_client_restrictions set reason_code=p_reason_code where client_id=p_client_id;
 insert into private.privacy_lifecycle_operations(request_id,client_id,actor_id,action,reference_code) values(p_request_id,p_client_id,actor,'restrict',p_reason_code) on conflict(request_id) do nothing;
 return jsonb_build_object('clientId',p_client_id,'restricted',true,'erased',false,'authSessionsRevoked',false);
end $$;

create function public.privacy_erasure_plan(p_client_id uuid,p_request_id uuid,p_qualified_decision_ref text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; inv jsonb; h text; prior private.privacy_lifecycle_operations%rowtype;
begin
 actor:=private.privacy_require_owner(p_client_id);
 if p_request_id is null or p_qualified_decision_ref is null or p_qualified_decision_ref !~ '^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,119}$' then raise exception 'qualified decision reference required' using errcode='22023';end if;
 if not private.privacy_client_restricted(p_client_id) then raise exception 'restrict access before erasure review' using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('privacy/'||p_request_id::text,0));
 inv:=private.privacy_snapshot(p_client_id,false);
 h:=encode(sha256(convert_to(jsonb_build_object('version','studio-las-app-erasure/1','clientId',p_client_id,'inventory',inv)::text,'UTF8')),'hex');
 select * into prior from private.privacy_lifecycle_operations where request_id=p_request_id;
 if found then
  if prior.client_id<>p_client_id or prior.actor_id<>actor or prior.action<>'erasure_plan' or prior.reference_code<>p_qualified_decision_ref or prior.manifest_hash<>h then raise exception 'erasure plan conflict; review new plan' using errcode='40001';end if;
 else insert into private.privacy_lifecycle_operations(request_id,client_id,actor_id,action,reference_code,manifest_hash,inventory) values(p_request_id,p_client_id,actor,'erasure_plan',p_qualified_decision_ref,h,inv);end if;
 return jsonb_build_object('version','studio-las-app-erasure/1','clientId',p_client_id,'plan_hash',h,'inventory',inv,'dryRun',true,'authorized',prior.authorized_at is not null,
 'residualObligations',jsonb_build_array('Auth account/session revocation and provider deletion','Storage bytes/versions','external provider and downloaded/offline copies','unlinked inquiry identity matching','backup expiry and restore suppression','minimized audit and lifecycle receipts retained pending qualified policy'));
end $$;

create function public.privacy_authorize_erasure(p_plan_request_id uuid,p_authorization_ref text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; plan private.privacy_lifecycle_operations%rowtype;
begin
 select * into plan from private.privacy_lifecycle_operations where request_id=p_plan_request_id for update;
 if not found or plan.action<>'erasure_plan' then raise exception 'erasure plan unavailable' using errcode='42501';end if;
 actor:=private.privacy_require_owner(plan.client_id);
 if plan.actor_id<>actor or p_authorization_ref is null or p_authorization_ref !~ '^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,119}$' or p_authorization_ref=plan.reference_code then raise exception 'separate reviewed authorization reference required' using errcode='22023';end if;
 if plan.authorized_at is not null and plan.authorization_ref<>p_authorization_ref then raise exception 'authorization conflict' using errcode='40001';end if;
 update private.privacy_lifecycle_operations set authorized_by=actor,authorization_ref=p_authorization_ref,authorized_at=coalesce(authorized_at,transaction_timestamp()) where request_id=p_plan_request_id;
 return jsonb_build_object('planRequestId',p_plan_request_id,'authorized',true,'erased',false);
end $$;

-- Owner-only transaction-local guard, not caller-set GUC alone. Called by legacy
-- source-history triggers; does not permit UPDATE or ordinary authenticated DELETE.
create function private.privacy_erasure_guard_allowed() returns boolean language sql stable
security invoker set search_path=pg_catalog as $$
 select current_user=pg_get_userbyid((select relowner from pg_class where oid='public.clients'::regclass))
 and current_setting('studio_las.lifecycle_erasure',true)='approved_retention_or_erasure'
$$;
revoke all on function private.privacy_erasure_guard_allowed() from public,anon;
grant execute on function private.privacy_erasure_guard_allowed() to authenticated;

-- Preserve every existing guard body verbatim after one DELETE-only privilege
-- clause. No triggers are disabled; all normal append-only behavior remains.
do $guards$
declare f record; body text; definition text; start_at integer; patched integer:=0;
begin
 for f in select p.oid,p.prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='private' and p.proname in (
 'guard_guidance_plan','guard_guidance_item','lock_guidance_item_content','guard_client_observation','guard_observation_note',
 'guard_imported_intake_source','guard_report_release','protect_questionnaire_response_history','protect_questionnaire_privacy_event_history') loop
  start_at:=strpos(lower(f.prosrc),'begin');
  if start_at=0 then raise exception 'unexpected lifecycle guard shape';end if;
  body:=overlay(f.prosrc placing 'begin
 if tg_op=''DELETE'' and private.privacy_erasure_guard_allowed() then return old;end if;
' from start_at for 5);
  definition:=pg_get_functiondef(f.oid);
  execute replace(definition,f.prosrc,body); patched:=patched+1;
 end loop;
 if patched<>9 then raise exception 'expected nine existing source-history guards, found %',patched;end if;
end $guards$;

create function public.privacy_erase_client(p_client_id uuid,p_plan_request_id uuid,p_expected_plan_hash text,p_confirmation text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; plan private.privacy_lifecycle_operations%rowtype; i record; inv jsonb; h text; affected integer; total integer:=0;
begin
 select * into plan from private.privacy_lifecycle_operations where request_id=p_plan_request_id for update;
 if not found or plan.client_id<>p_client_id or plan.action<>'erasure_plan' then raise exception 'erasure plan unavailable' using errcode='42501';end if;
 -- Retry after deletion is possible only for the same owner AAL2 and exact receipt.
 if plan.erased_at is not null then
  if auth.uid() is null or not private.is_trainer() or coalesce(auth.jwt()->>'aal','')<>'aal2' or plan.actor_id<>private.current_profile_id() or p_expected_plan_hash is distinct from plan.manifest_hash or p_confirmation is distinct from 'ERASE-APPLICATION-DATA' then raise exception 'erasure receipt unavailable' using errcode='42501';end if;
  return jsonb_build_object('clientId',p_client_id,'applicationRowsErased',true,'completeErasure',false,'alreadyApplied',true,'residualObligationsOpen',true);
 end if;
 actor:=private.privacy_require_owner(p_client_id);
 if plan.actor_id<>actor or plan.authorized_by is distinct from actor or plan.authorized_at is null or p_confirmation is distinct from 'ERASE-APPLICATION-DATA' or p_expected_plan_hash is distinct from plan.manifest_hash then raise exception 'reviewed explicit erasure authorization required' using errcode='42501';end if;
 if not private.privacy_client_restricted(p_client_id) then raise exception 'client restriction required' using errcode='55000';end if;
 -- Lock all inventoried app relations before revalidation: prevents edits/new FK
 -- dependents racing the approved snapshot. Short deliberate maintenance operation.
 for i in select * from private.privacy_lifecycle_inventory order by table_name loop
  if to_regclass('public.'||i.table_name) is not null then execute format('lock table public.%I in share row exclusive mode',i.table_name);end if;
 end loop;
 inv:=private.privacy_snapshot(p_client_id,false);
 h:=encode(sha256(convert_to(jsonb_build_object('version','studio-las-app-erasure/1','clientId',p_client_id,'inventory',inv)::text,'UTF8')),'hex');
 if h<>plan.manifest_hash then raise exception 'erasure inventory changed; new review required' using errcode='40001';end if;
 perform set_config('studio_las.lifecycle_erasure','approved_retention_or_erasure',true);
 for i in select * from private.privacy_lifecycle_inventory order by erase_order loop
  if to_regclass('public.'||i.table_name) is null then continue;end if;
  execute format('delete from public.%I r where %s',i.table_name,i.predicate_sql) using p_client_id;
  get diagnostics affected=row_count; total:=total+affected;
 end loop;
 perform set_config('studio_las.lifecycle_erasure','',true);
 update private.privacy_lifecycle_operations set erased_at=transaction_timestamp() where request_id=p_plan_request_id;
 return jsonb_build_object('clientId',p_client_id,'applicationRowsErased',true,'deletedRows',total,'completeErasure',false,'residualObligationsOpen',true);
end $$;

revoke all on function public.privacy_export_client(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.privacy_restrict_client(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.privacy_erasure_plan(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.privacy_authorize_erasure(uuid,text) from public,anon,authenticated;
revoke all on function public.privacy_erase_client(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.privacy_export_client(uuid,uuid,text),public.privacy_restrict_client(uuid,uuid,text),public.privacy_erasure_plan(uuid,uuid,text),public.privacy_authorize_erasure(uuid,text),public.privacy_erase_client(uuid,uuid,text,text) to authenticated;

-- Resolve indirect parents outside their own RLS, so hiding a restricted parent
-- cannot accidentally turn a NOT EXISTS policy into permission to read its child.
create function private.privacy_related_restricted(p_kind text,p_parent_id uuid) returns boolean
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare client uuid;
begin
 case p_kind
 when 'inquiry' then select converted_client_id into client from public.inquiries where id=p_parent_id;
 when 'observation' then select client_id into client from public.guidance_events where id=p_parent_id;
 when 'pilot' then select client_id into client from public.guidance_pilots where id=p_parent_id;
 else raise exception 'unsupported lifecycle parent' using errcode='22023';end case;
 return private.privacy_client_restricted(client);
end $$;
revoke all on function private.privacy_related_restricted(text,uuid) from public,anon;
grant execute on function private.privacy_related_restricted(text,uuid) to authenticated;

-- Additional restrictive gate covers direct owner policies (not only helpers).
do $policies$
declare i record; predicate text;
begin
 for i in select * from private.privacy_lifecycle_inventory loop
  if to_regclass('public.'||i.table_name) is null then continue;end if;
  predicate:=case i.table_name when 'clients' then 'not private.privacy_client_restricted(id)'
  when 'inquiries' then 'converted_client_id is null or not private.privacy_client_restricted(converted_client_id)'
  when 'inquiry_decisions' then 'not private.privacy_related_restricted(''inquiry'',inquiry_id)'
  when 'guidance_observation_notes' then 'not private.privacy_related_restricted(''observation'',observation_id)'
  when 'guidance_pilot_feedback' then 'not private.privacy_related_restricted(''pilot'',pilot_id)'
  else 'not private.privacy_client_restricted(client_id)' end;
  execute format('create policy privacy_restriction_gate on public.%I as restrictive for all to authenticated using (%s) with check (%s)',i.table_name,predicate,predicate);
 end loop;
end $policies$;
commit;
