-- Unreleased local integration candidate. No remote activation or provider erasure.
begin;
-- Reuse Supabase's session identity and existing profile/ownership model.
-- A signed JWT alone does not establish that its session still exists.
create function private.auth_session_present() returns boolean language plpgsql stable
security definer set search_path=pg_catalog,auth as $$
declare sid uuid; uid uuid:=auth.uid(); ok boolean;
begin
 if uid is null or to_regclass('auth.sessions') is null then return false;end if;
 sid:=nullif(auth.jwt()->>'session_id','')::uuid;
 if sid is null then return false;end if;
 execute $q$select exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id
 where s.id=$1 and s.user_id=$2
 and (to_jsonb(s)->>'not_after' is null or (to_jsonb(s)->>'not_after')::timestamptz>now())
 and (to_jsonb(u)->>'banned_until' is null or (to_jsonb(u)->>'banned_until')::timestamptz<=now())
 and to_jsonb(u)->>'deleted_at' is null)$q$ into ok using sid,uid;
 return coalesce(ok,false);
 exception when invalid_text_representation or invalid_datetime_format then return false;
end $$;
revoke all on function private.auth_session_present() from public,anon;
grant execute on function private.auth_session_present() to authenticated;
create or replace function private.current_profile_id() returns uuid language sql stable
security definer set search_path=pg_catalog,public,private as $$
 select id from public.profiles where auth_user_id=auth.uid() and private.auth_session_present() limit 1
$$;
-- Existing is_trainer/is_client read auth.uid directly. Add an independent deny
-- to all existing authenticated RLS policies, including Storage and own profile.
do $rls$
declare t record;
begin
 for t in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where c.relkind='r' and c.relrowsecurity and (n.nspname='public' or (n.nspname='storage' and c.relname='objects')) loop
  execute format('create policy studio_las_live_session on %I.%I as restrictive for all to authenticated using (private.auth_session_present()) with check (private.auth_session_present())',t.nspname,t.relname);
 end loop;
end $rls$;

-- Exact Storage scope, including orphan objects under the canonical UUID prefix.
-- Never DELETE storage.objects via SQL: the Storage API owns physical bytes.
create function private.privacy_storage_inventory(p_client_id uuid) returns jsonb language plpgsql stable
security invoker set search_path=pg_catalog,public,private,storage as $$
declare result jsonb;
begin
 if exists(select 1 from public.client_documents d where d.client_id=p_client_id and
 ((d.storage_bucket is not null and d.storage_bucket<>'studio-las-client-documents')
 or (d.storage_path is not null and private.storage_object_client_id(d.storage_path) is distinct from p_client_id)))
 then raise exception 'unreviewed or cross-client document dependency' using errcode='55000';end if;
 if exists(select 1 from public.client_documents d where d.client_id<>p_client_id
 and d.storage_bucket='studio-las-client-documents' and private.storage_object_client_id(d.storage_path)=p_client_id)
 then raise exception 'shared Storage dependency requires review' using errcode='55000';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'bucket_id',o.bucket_id,'name',o.name,
 'version',to_jsonb(o)->>'version','updated_at',to_jsonb(o)->>'updated_at','metadata',o.metadata)
 order by o.name,o.id),'[]'::jsonb) into result from storage.objects o
 where o.bucket_id='studio-las-client-documents' and private.storage_object_client_id(o.name)=p_client_id;
 return result;
end $$;
revoke all on function private.privacy_storage_inventory(uuid) from public,anon,authenticated;
create table private.privacy_storage_erasure_scopes(
 plan_request_id uuid primary key, client_id uuid not null, inventory jsonb,
 inventory_sha256 text not null, object_count integer not null,
 prepared_at timestamptz not null default now(), completed_at timestamptz);
alter table private.privacy_storage_erasure_scopes enable row level security;
revoke all on private.privacy_storage_erasure_scopes from public,anon,authenticated;
comment on table private.privacy_storage_erasure_scopes is 'Temporary reviewed API object scope; raw names cleared after API deletion, retaining count/hash. Retention unresolved.';

create function public.privacy_storage_export_scope(p_client_id uuid) returns jsonb language plpgsql
security definer set search_path=pg_catalog,public,private as $$
begin
 perform private.privacy_require_owner(p_client_id);
 return jsonb_build_object('clientId',p_client_id,'objects',private.privacy_storage_inventory(p_client_id),
  'bytesIncluded',false,'versionsAndBackupsVerified',false);
end $$;

create function public.privacy_prepare_storage_erasure(p_client_id uuid,p_plan_request_id uuid,p_expected_plan_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare plan private.privacy_lifecycle_operations%rowtype; prior private.privacy_storage_erasure_scopes%rowtype;
 inv jsonb; h text; app_hash text;
begin
 perform private.privacy_require_owner(p_client_id);
 select * into plan from private.privacy_lifecycle_operations where request_id=p_plan_request_id for update;
 if plan.client_id is distinct from p_client_id or plan.action is distinct from 'erasure_plan'
 or plan.actor_id is distinct from private.current_profile_id() or plan.authorized_by is distinct from private.current_profile_id()
 or plan.authorized_at is null or plan.manifest_hash is distinct from p_expected_plan_hash
 or not private.privacy_client_restricted(p_client_id)
 then raise exception 'reviewed exact erasure authorization required' using errcode='42501';end if;
 select * into prior from private.privacy_storage_erasure_scopes where plan_request_id=p_plan_request_id;
 if prior.completed_at is not null then return jsonb_build_object('alreadyCompleted',true,'objects','[]'::jsonb,'scopeHash',prior.inventory_sha256);end if;
 app_hash:=encode(sha256(convert_to(jsonb_build_object('version','studio-las-app-erasure/1','clientId',p_client_id,
 'inventory',private.privacy_snapshot(p_client_id,false))::text,'UTF8')),'hex');
 if app_hash<>plan.manifest_hash then raise exception 'app dependencies changed; new review required' using errcode='40001';end if;
 inv:=private.privacy_storage_inventory(p_client_id);h:=encode(sha256(convert_to(inv::text,'UTF8')),'hex');
 if prior.plan_request_id is not null and prior.inventory_sha256<>h then
  raise exception 'Storage dependencies changed; new review required' using errcode='40001';end if;
 insert into private.privacy_storage_erasure_scopes(plan_request_id,client_id,inventory,inventory_sha256,object_count)
 values(p_plan_request_id,p_client_id,inv,h,jsonb_array_length(inv)) on conflict do nothing;
 return jsonb_build_object('planRequestId',p_plan_request_id,'objects',inv,'scopeHash',h,
 'deleteThroughStorageAPIOnly',true,'reviewStorageScopeBeforeExecution',true);
end $$;

create function public.privacy_complete_storage_erasure(p_client_id uuid,p_plan_request_id uuid,p_scope_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare scope private.privacy_storage_erasure_scopes%rowtype; plan private.privacy_lifecycle_operations%rowtype;
begin
 perform private.privacy_require_owner(p_client_id);
 select * into plan from private.privacy_lifecycle_operations where request_id=p_plan_request_id for update;
 select * into scope from private.privacy_storage_erasure_scopes where plan_request_id=p_plan_request_id for update;
 if scope.client_id is distinct from p_client_id or scope.inventory_sha256 is distinct from p_scope_hash
 or plan.authorized_by is distinct from private.current_profile_id() or plan.authorized_at is null
 or not private.privacy_client_restricted(p_client_id)
 then raise exception 'reviewed Storage scope required' using errcode='42501';end if;
 if jsonb_array_length(private.privacy_storage_inventory(p_client_id))<>0 then
  raise exception 'Storage API objects still exist' using errcode='55000';end if;
 update private.privacy_storage_erasure_scopes set completed_at=coalesce(completed_at,now()),inventory=null where plan_request_id=p_plan_request_id;
 return jsonb_build_object('currentObjectsAbsent',true,'deletedObjectCount',scope.object_count,
 'physicalBytesVerifiedBySQL',false,'providerCopiesAndBackupsVerified',false);
end $$;

-- The canonical app erasure now refuses to orphan current Storage objects.
alter function public.privacy_erase_client(uuid,uuid,text,text) set schema private;
alter function private.privacy_erase_client(uuid,uuid,text,text) rename to privacy_erase_app_pre_storage;
revoke all on function private.privacy_erase_app_pre_storage(uuid,uuid,text,text) from public,anon,authenticated;
create function public.privacy_erase_client(p_client_id uuid,p_plan_request_id uuid,p_expected_plan_hash text,p_confirmation text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare scope private.privacy_storage_erasure_scopes%rowtype; plan private.privacy_lifecycle_operations%rowtype;
begin
 select * into plan from private.privacy_lifecycle_operations where request_id=p_plan_request_id;
 if plan.erased_at is null then
  perform private.privacy_require_owner(p_client_id);
  select * into scope from private.privacy_storage_erasure_scopes where plan_request_id=p_plan_request_id;
  if scope.client_id is distinct from p_client_id or scope.completed_at is null
   or jsonb_array_length(private.privacy_storage_inventory(p_client_id))<>0 then
   raise exception 'review and complete Storage API removal before app erasure' using errcode='55000';end if;
 end if;
 return private.privacy_erase_app_pre_storage(p_client_id,p_plan_request_id,p_expected_plan_hash,p_confirmation);
end $$;

revoke all on function public.privacy_storage_export_scope(uuid) from public,anon;
revoke all on function public.privacy_prepare_storage_erasure(uuid,uuid,text) from public,anon;
revoke all on function public.privacy_complete_storage_erasure(uuid,uuid,text) from public,anon;
revoke all on function public.privacy_erase_client(uuid,uuid,text,text) from public,anon;
grant execute on function public.privacy_storage_export_scope(uuid),public.privacy_prepare_storage_erasure(uuid,uuid,text),
public.privacy_complete_storage_erasure(uuid,uuid,text),public.privacy_erase_client(uuid,uuid,text,text) to authenticated;
commit;
