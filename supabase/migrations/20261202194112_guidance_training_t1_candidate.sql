-- LOCAL CANDIDATE ONLY. No backfill, activation, remote execution or new Plan.
begin;
alter table public.home_plans add column training_units jsonb not null default '[]'::jsonb
  check(jsonb_typeof(training_units)='array' and jsonb_array_length(training_units)<=30);
alter table public.home_plans
  add column qualified_pwd_session_id uuid references public.sessions(id) on delete set null,
  add column qualified_pwd_version_hash text,
  add column qualification_invalidated_at timestamptz,
  add column qualified_at timestamptz,
  add column qualified_by uuid references public.profiles(id) on delete set null;
alter table public.home_plan_items add column training_spec jsonb not null default '{}'::jsonb
  check(jsonb_typeof(training_spec)='object');

alter table public.exercises alter column quality_status set default 'draft';
alter table public.exercises
  add column catalog_id text,
  add column name_en text,
  add column aliases text[] not null default '{}',
  add column movement_patterns text[] not null default '{}',
  add column work_areas text[] not null default '{}',
  add column equipment_list text[] not null default '{}',
  add column settings text[] not null default '{}',
  add column setting_requirements text[] not null default '{}',
  add column dosage_units text[] not null default '{}',
  add column load_units text[] not null default '{}',
  add column cues text[] not null default '{}',
  add column family_id text,
  add column variant_relations jsonb not null default '[]'::jsonb check(jsonb_typeof(variant_relations)='array'),
  add column origin text,
  add column gap_reason text,
  add column authorship jsonb not null default '{}'::jsonb check(jsonb_typeof(authorship)='object'),
  add column provenance jsonb not null default '[]'::jsonb check(jsonb_typeof(provenance)='array'),
  add column instruction_urls text[] not null default '{}',
  add column content_revision integer not null default 1 check(content_revision>=1),
  add column content_sha256 text,
  add column imported_catalog_sha256 text,
  add column review_queue_rank integer,
  add column text_review_status text not null default 'draft_needs_trainer_review' check(text_review_status in ('draft_needs_trainer_review','reviewed','rejected')),
  add column text_reviewed_hash text,
  add column text_reviewed_at timestamptz,
  add column text_reviewed_by uuid references public.profiles(id) on delete set null,
  add column video_review_status text not null default 'not_reviewed' check(video_review_status in ('not_reviewed','no_source_video','reviewed','rejected','not_applicable')),
  add column approved_video_url text,
  add column video_reviewed_at timestamptz,
  add column video_reviewed_by uuid references public.profiles(id) on delete set null,
  add column video_reviewed_for_hash text,
  add column video_reviewed_for_revision integer,
  add column rights_status text not null default 'unconfirmed' check(rights_status in ('unconfirmed','confirmed','rejected','not_needed')),
  add column rights_usage_scope text check(rights_usage_scope is null or rights_usage_scope in ('external_link_only','owned_recording','public_licensed','none')),
  add column rights_note text,
  add column rights_confirmed_at timestamptz,
  add column rights_confirmed_by uuid references public.profiles(id) on delete set null;
create unique index exercises_catalog_id_unique on public.exercises(catalog_id) where catalog_id is not null and deleted_at is null;
create index exercises_review_queue_idx on public.exercises(review_queue_rank nulls last, name) where deleted_at is null;

create table public.guidance_training_executions (
 id uuid primary key,
 client_id uuid not null references public.clients(id) on delete cascade,
 home_plan_id uuid not null,
 unit_id text not null,
 session_id uuid references public.sessions(id) on delete set null,
 source_actor_id uuid not null references public.profiles(id) on delete cascade,
 source_actor_type text not null check(source_actor_type in ('client','trainer')),
 started_at timestamptz not null default now(),
 release_version integer not null,
 content_revision integer not null,
 instruction_snapshot jsonb not null,
 constraint training_execution_plan_client_fk foreign key(home_plan_id,client_id) references public.home_plans(id,client_id) on delete cascade,
 constraint training_execution_id_client_unique unique(id,client_id)
);
create table public.guidance_training_checkpoints (
 id uuid primary key,
 execution_id uuid not null,
 client_id uuid not null,
 revision integer not null check(revision>0),
 expected_revision integer not null check(expected_revision>=0),
 predecessor_id uuid references public.guidance_training_checkpoints(id) on delete cascade,
 kind text not null check(kind in ('checkpoint','correction')),
 status text not null check(status in ('in_progress','completed','stopped')),
 payload jsonb not null,
 reason text,
 source_actor_id uuid not null references public.profiles(id) on delete cascade,
 source_actor_type text not null check(source_actor_type in ('client','trainer')),
 effort_source text check(effort_source is null or effort_source='client_reported'),
 recorded_at timestamptz not null default now(),
 constraint training_checkpoint_execution_client_fk foreign key(execution_id,client_id) references public.guidance_training_executions(id,client_id) on delete cascade,
 unique(execution_id,revision),
 check(kind<>'correction' or (reason is not null and length(btrim(reason)) between 1 and 500))
);
create table public.guidance_training_decisions (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references public.clients(id) on delete cascade,
 execution_id uuid not null,
 checkpoint_revision integer not null,
 checkpoint_id uuid not null references public.guidance_training_checkpoints(id) on delete cascade,
 interpretation text not null check(length(btrim(interpretation)) between 1 and 4000),
 decision text not null check(length(btrim(decision)) between 1 and 1000),
 created_by uuid not null references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now(),
 constraint training_decision_execution_client_fk foreign key(execution_id,client_id) references public.guidance_training_executions(id,client_id) on delete cascade
);
create index training_execution_history on public.guidance_training_executions(client_id,started_at desc,id desc);
create index training_checkpoint_history on public.guidance_training_checkpoints(execution_id,revision);
create index training_decision_history on public.guidance_training_decisions(execution_id,created_at);

create function private.training_require_actor(p_client_id uuid) returns text
language plpgsql security invoker set search_path=pg_catalog,public,private,auth as $$
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 if private.is_trainer() then
  perform private.require_trainer_aal2_for_guidance(p_client_id);
  return 'trainer';
 end if;
 if not private.is_client() then raise exception 'client access required' using errcode='42501'; end if;
 perform 1 from public.client_users cu join public.clients c on c.id=cu.client_id
 where cu.client_id=p_client_id and cu.user_id=private.current_profile_id() and cu.status='active'
  and c.status='active' and c.deleted_at is null for share of cu,c;
 if not found or not private.client_can_access_client(p_client_id) then
  raise exception 'client access denied' using errcode='42501';
 end if;
 return 'client';
end $$;

create function private.training_object(p_value jsonb,p_allowed text[],p_required text[] default '{}') returns void
language plpgsql immutable security invoker set search_path=pg_catalog as $$
begin
 if jsonb_typeof(p_value) is distinct from 'object'
  or exists(select 1 from jsonb_object_keys(p_value) k where not(k=any(p_allowed)))
  or not(p_value ?& p_required) then
  raise exception 'invalid or unknown training fields' using errcode='22023';
 end if;
end $$;

create function private.training_catalog_uuid(p_catalog_id text) returns uuid
language sql immutable security invoker set search_path=pg_catalog as $$
 select (
  substr(h,1,8)||'-'||substr(h,9,4)||'-5'||substr(h,14,3)||'-'
  ||(array['8','9','a','b'])[1+(get_byte(decode(substr(h,17,2),'hex'),0)&3)]
  ||substr(h,18,3)||'-'||substr(h,21,12)
 )::uuid
 from (select md5('studio-las-exercise-catalog-v1:'||btrim(p_catalog_id)) as h) x;
$$;

create function private.training_catalog_content_hash(p_name text,p_instruction text,p_cues text[]) returns text
language sql immutable security invoker set search_path=pg_catalog as $$
 select 'local-sha256:'||encode(
  pg_catalog.sha256(convert_to(
   jsonb_build_object('name',btrim(coalesce(p_name,'')),'instruction',btrim(coalesce(p_instruction,'')),'cues',coalesce(to_jsonb(p_cues),'[]'::jsonb))::text,
   'UTF8'
  )),
  'hex'
 );
$$;

create function private.training_exercises_guard() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public,private as $$
declare owner_role name; privileged boolean;
begin
 owner_role:=pg_get_userbyid((select relowner from pg_class where oid='public.exercises'::regclass));
 privileged:=(current_user=owner_role);
 if not privileged then
  if tg_op='INSERT' then
   if new.quality_status='reviewed' or new.text_review_status='reviewed' or new.video_review_status='reviewed'
    or new.rights_status='confirmed' or new.approved_video_url is not null or new.text_reviewed_hash is not null
    or new.text_reviewed_at is not null or new.text_reviewed_by is not null or new.video_reviewed_at is not null
    or new.video_reviewed_by is not null or new.video_reviewed_for_hash is not null or new.video_reviewed_for_revision is not null
    or new.rights_confirmed_at is not null or new.rights_confirmed_by is not null or new.video_url is not null then
    raise exception 'exercise qualification requires controlled review action' using errcode='42501';
   end if;
  else
   if new.quality_status is distinct from old.quality_status
    or new.text_review_status is distinct from old.text_review_status
    or new.text_reviewed_hash is distinct from old.text_reviewed_hash
    or new.text_reviewed_at is distinct from old.text_reviewed_at
    or new.text_reviewed_by is distinct from old.text_reviewed_by
    or new.video_review_status is distinct from old.video_review_status
    or new.approved_video_url is distinct from old.approved_video_url
    or new.video_reviewed_at is distinct from old.video_reviewed_at
    or new.video_reviewed_by is distinct from old.video_reviewed_by
    or new.video_reviewed_for_hash is distinct from old.video_reviewed_for_hash
    or new.video_reviewed_for_revision is distinct from old.video_reviewed_for_revision
    or new.rights_status is distinct from old.rights_status
    or new.rights_usage_scope is distinct from old.rights_usage_scope
    or new.rights_note is distinct from old.rights_note
    or new.rights_confirmed_at is distinct from old.rights_confirmed_at
    or new.rights_confirmed_by is distinct from old.rights_confirmed_by
    or new.catalog_id is distinct from old.catalog_id
    or new.imported_catalog_sha256 is distinct from old.imported_catalog_sha256
    or new.video_url is distinct from old.video_url then
    raise exception 'exercise qualification requires controlled review action' using errcode='42501';
   end if;
   if new.content_sha256 is distinct from old.content_sha256 or new.content_revision is distinct from old.content_revision
    or new.name is distinct from old.name or new.client_instruction is distinct from old.client_instruction
    or new.cues is distinct from old.cues then
    new.text_review_status:='draft_needs_trainer_review';
    new.text_reviewed_hash:=null; new.text_reviewed_at:=null; new.text_reviewed_by:=null;
    new.quality_status:='draft';
    new.video_review_status:=case when coalesce(array_length(new.instruction_urls,1),0)=0 and old.video_review_status='no_source_video' then 'no_source_video' else 'not_reviewed' end;
    new.approved_video_url:=null; new.video_url:=null;
    new.video_reviewed_at:=null; new.video_reviewed_by:=null;
    new.video_reviewed_for_hash:=null; new.video_reviewed_for_revision:=null;
   end if;
  end if;
 else
  if tg_op='INSERT' and new.catalog_id is not null and (new.quality_status='reviewed' or new.text_review_status='reviewed'
   or new.video_review_status='reviewed' or new.rights_status='confirmed') then
   raise exception 'draft catalog import cannot auto-approve reviewed status' using errcode='23514';
  end if;
  if tg_op='INSERT' and new.catalog_id is null and new.quality_status='reviewed' and new.text_review_status='draft_needs_trainer_review' then
   if nullif(btrim(coalesce(new.client_instruction,'')),'') is null then
    raise exception 'reviewed exercise requires client instruction' using errcode='23514';
   end if;
   new.text_review_status:='reviewed';
   new.text_reviewed_hash:=coalesce(new.content_sha256,private.training_catalog_content_hash(new.name,new.client_instruction,new.cues));
  end if;
 end if;
 if new.text_review_status='reviewed' and nullif(btrim(coalesce(new.client_instruction,'')),'') is null then
  raise exception 'reviewed exercise requires non-empty client instruction' using errcode='23514';
 end if;
 if new.catalog_id is not null and new.text_review_status='reviewed'
  and (new.content_sha256 is null or new.text_reviewed_hash is distinct from new.content_sha256) then
  raise exception 'reviewed catalog text must bind exact content hash' using errcode='23514';
 end if;
 if new.video_review_status='reviewed' then
  if new.rights_status is distinct from 'confirmed'
   or new.approved_video_url is null or new.approved_video_url !~ '^https://'
   or new.video_reviewed_for_revision is distinct from new.content_revision
   or (new.content_sha256 is not null and new.video_reviewed_for_hash is distinct from new.content_sha256) then
   raise exception 'reviewed video requires confirmed rights, https url and exact content version binding' using errcode='23514';
  end if;
 end if;
 return new;
end $$;
create trigger training_exercises_05_review_guard before insert or update on public.exercises for each row execute function private.training_exercises_guard();

create function private.training_validate_set(p_set jsonb,p_planned boolean,p_fields jsonb default '{}') returns void
language plpgsql immutable security invoker set search_path=pg_catalog,private as $$
declare k text; v jsonb; n numeric; allowed text[];
begin
 allowed:=array['kind','load','loadUnit','bandLabel','durationSeconds','distanceM','restSeconds','rpe','rir'];
 allowed:=allowed||case when p_planned then array['repetitionsMin','repetitionsMax'] else array['repetitions','confirmed'] end;
 perform private.training_object(p_set,allowed,array['kind']);
 if jsonb_typeof(p_set->'kind') is distinct from 'string' or not coalesce(p_set->>'kind' in ('warmup','working'),false) then
  raise exception 'explicit warmup or working set required' using errcode='22023'; end if;
 if not p_planned and p_set->'confirmed' is distinct from 'true'::jsonb then
  raise exception 'actual set values require explicit confirmation' using errcode='22023'; end if;
 for k,v in select * from jsonb_each(p_set) loop
  if k in ('kind','confirmed','loadUnit') then continue; end if;
  if k='bandLabel' then
   if not p_planned and not(p_fields ? 'load') then raise exception 'unrequested actual parameter' using errcode='22023'; end if;
   if jsonb_typeof(v) is distinct from 'string' or length(btrim(v#>>'{}')) not between 1 and 80 then
    raise exception 'explicit band resistance label required' using errcode='22023'; end if;
   continue;
  end if;
  if not p_planned and not(p_fields ? k) then raise exception 'unrequested actual parameter' using errcode='22023'; end if;
  if jsonb_typeof(v) is distinct from 'number' then raise exception 'actual values must be numeric, not null or text' using errcode='22023'; end if;
  n:=(v#>>'{}')::numeric;
  if n<0 or n>1000000 or (k in ('repetitions','repetitionsMin','repetitionsMax','rir') and trunc(n)<>n)
   or (k='rpe' and n>10) then raise exception 'training parameter out of range' using errcode='22023'; end if;
 end loop;
 if p_set ? 'loadUnit' then
  if jsonb_typeof(p_set->'loadUnit') is distinct from 'string'
   or not coalesce(p_set->>'loadUnit' in ('kg','lb','bodyweight','band_label'),false) then
   raise exception 'explicit supported load unit required' using errcode='22023'; end if;
  if p_set->>'loadUnit'='band_label' then
   if not(p_set ? 'bandLabel') or (p_set ? 'load') then
    raise exception 'band resistance requires band label without numeric load' using errcode='22023'; end if;
  else
   if not(p_set ? 'load') or (p_set ? 'bandLabel') then
    raise exception 'explicit numeric load and unit required' using errcode='22023'; end if;
  end if;
 elsif (p_set ? 'load') or (p_set ? 'bandLabel') then
  raise exception 'explicit supported load unit required' using errcode='22023';
 end if;
 if p_planned and p_set ? 'repetitionsMin' and p_set ? 'repetitionsMax'
  and (p_set->>'repetitionsMin')::numeric>(p_set->>'repetitionsMax')::numeric then
  raise exception 'planned repetition range is reversed' using errcode='22023'; end if;
end $$;

create function private.training_validate_spec(p_spec jsonb) returns void
language plpgsql immutable security invoker set search_path=pg_catalog,private as $$
declare row jsonb; variant jsonb; vk text; reason jsonb; level integer;
begin
 perform private.training_object(p_spec,array['unitId','recordingLevel','requestedFields','plannedSets','variants','group','exerciseSnapshot'],array['unitId','recordingLevel','requestedFields','plannedSets','variants']);
 if jsonb_typeof(p_spec->'unitId') is distinct from 'string' or length(btrim(p_spec->>'unitId')) not between 1 and 80 then
  raise exception 'typed unit identity required' using errcode='22023'; end if;
 if jsonb_typeof(p_spec->'recordingLevel') is distinct from 'number' or (p_spec->>'recordingLevel') !~ '^[012]$' then
  raise exception 'recording level 0, 1 or 2 required' using errcode='22023'; end if;
 level:=(p_spec->>'recordingLevel')::integer;
 perform private.training_object(p_spec->'requestedFields',array['status','kind','repetitions','load','durationSeconds','distanceM','restSeconds','rpe','rir','note']);
 for reason in select value from jsonb_each(p_spec->'requestedFields') loop
  if jsonb_typeof(reason) is distinct from 'string' or length(btrim(reason#>>'{}')) not between 1 and 300 then
   raise exception 'each collected field requires a decision purpose' using errcode='22023'; end if;
 end loop;
 if (level=0 and p_spec->'requestedFields'<>'{}'::jsonb) or (level>0 and p_spec->'requestedFields'='{}'::jsonb)
  or (level=1 and (not(p_spec->'requestedFields' ? 'status')
   or exists(select 1 from jsonb_object_keys(p_spec->'requestedFields') k where k not in ('status','note')))) then
  raise exception 'recording fields do not match selected level' using errcode='22023'; end if;
 if level=2 and not exists(select 1 from jsonb_object_keys(p_spec->'requestedFields') k
  where k in ('repetitions','load','durationSeconds','distanceM','restSeconds','rpe','rir')) then
  raise exception 'structured recording requires at least one decision-relevant numeric parameter' using errcode='22023'; end if;
 if jsonb_typeof(p_spec->'plannedSets') is distinct from 'array' or jsonb_array_length(p_spec->'plannedSets')>100 then
  raise exception 'bounded planned set array required' using errcode='22023'; end if;
 for row in select * from jsonb_array_elements(p_spec->'plannedSets') loop perform private.training_validate_set(row,true); end loop;
 perform private.training_object(p_spec->'variants',array['minimum','short','substitute']);
 for vk,variant in select * from jsonb_each(p_spec->'variants') loop
  perform private.training_object(variant,array['label','instruction','stopCriteria','plannedSets','exerciseId','exerciseSnapshot','clientCue','inheritBaseCue','useVideo','videoUrl'],array['instruction','stopCriteria','plannedSets']);
  if jsonb_typeof(variant->'instruction') is distinct from 'string' or jsonb_typeof(variant->'stopCriteria') is distinct from 'string'
   or (variant ? 'label' and jsonb_typeof(variant->'label') is distinct from 'string')
   or (variant ? 'clientCue' and variant->'clientCue'<>'null'::jsonb and (jsonb_typeof(variant->'clientCue') is distinct from 'string' or length(btrim(variant->>'clientCue')) not between 1 and 4000))
   or (variant ? 'inheritBaseCue' and jsonb_typeof(variant->'inheritBaseCue') is distinct from 'boolean')
   or (variant ? 'useVideo' and jsonb_typeof(variant->'useVideo') is distinct from 'boolean')
   or length(btrim(coalesce(variant->>'instruction',''))) not between 1 and 4000 or length(btrim(coalesce(variant->>'stopCriteria',''))) not between 1 and 4000
   or jsonb_typeof(variant->'plannedSets') is distinct from 'array' or jsonb_array_length(variant->'plannedSets')>100 then
   raise exception 'variant instruction, dose and boundary required' using errcode='22023'; end if;
  if variant ? 'videoUrl' and variant->'videoUrl'<>'null'::jsonb then
   if jsonb_typeof(variant->'videoUrl') is distinct from 'string'
    or (variant->>'videoUrl') !~ '^https://'
    or variant->'exerciseSnapshot'->>'videoReview' is distinct from 'reviewed'
    or variant->'exerciseSnapshot'->>'rightsStatus' is distinct from 'confirmed'
    or variant->>'videoUrl' is distinct from variant->'exerciseSnapshot'->>'approvedVideoUrl' then
    raise exception 'variant video must bind its own reviewed and rights-confirmed exercise snapshot' using errcode='23514'; end if;
   if vk='substitute' and (not(variant ? 'exerciseId') or variant->'exerciseSnapshot'->>'id' is distinct from variant->>'exerciseId') then
    raise exception 'substitute video must match substitute exercise snapshot' using errcode='23514'; end if;
  end if;
  for row in select * from jsonb_array_elements(variant->'plannedSets') loop perform private.training_validate_set(row,true); end loop;
 end loop;
 if p_spec ? 'group' then
  perform private.training_object(p_spec->'group',array['label','order'],array['label','order']);
  if jsonb_typeof(p_spec->'group'->'label') is distinct from 'string' or length(p_spec->'group'->>'label') not between 1 and 80
   or jsonb_typeof(p_spec->'group'->'order') is distinct from 'number'
   or not coalesce((p_spec->'group'->>'order') ~ '^[0-9]{1,4}$',false) then raise exception 'invalid exercise group' using errcode='22023'; end if;
 end if;
end $$;

create function private.training_exercise_snapshot(p_exercise_id uuid,p_include_video boolean default false) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $$
declare e public.exercises%rowtype; v_video_ok boolean;
begin
 select * into e from public.exercises where id=p_exercise_id and deleted_at is null
  and quality_status='reviewed'
  and ((catalog_id is not null and text_review_status='reviewed' and text_reviewed_hash is not null and text_reviewed_hash=content_sha256)
   or (catalog_id is null and text_review_status<>'rejected'))
  and (owner_trainer_id is null or owner_trainer_id=private.current_profile_id());
 if not found or nullif(btrim(e.client_instruction),'') is null then
  raise exception 'choose a reviewed exercise with an approved instruction; manual or draft library conversion requires separate review' using errcode='23514'; end if;
 v_video_ok:=e.video_review_status='reviewed' and e.rights_status='confirmed'
  and e.approved_video_url is not null and e.approved_video_url ~ '^https://'
  and e.video_reviewed_for_revision is not distinct from e.content_revision
  and (e.content_sha256 is null or e.video_reviewed_for_hash is not distinct from e.content_sha256);
 if p_include_video and not v_video_ok then
  raise exception 'selected video requires reviewed video and confirmed rights for this exact exercise version' using errcode='23514'; end if;
 return jsonb_build_object(
  'id',e.id,
  'catalogId',e.catalog_id,
  'name',e.name,
  'clientName',e.client_name,
  'instruction',e.client_instruction,
  'source',e.source,
  'sourceUpdatedAt',e.updated_at,
  'contentRevision',e.content_revision,
  'contentSha256',e.content_sha256,
  'loadUnits',to_jsonb(e.load_units),
  'instructionReview','reviewed',
  'textReviewedHash',e.text_reviewed_hash,
  'videoReview',case when p_include_video and v_video_ok then 'reviewed' when v_video_ok then 'reviewed' else e.video_review_status end,
  'rightsStatus',e.rights_status,
  'rightsScope',e.rights_usage_scope,
  'approvedVideoUrl',case when p_include_video and v_video_ok then e.approved_video_url else null end
 );
end $$;

create function private.training_immutable() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if tg_op='DELETE'
  and current_user in (pg_get_userbyid((select relowner from pg_class where oid='public.guidance_training_executions'::regclass)),'service_role')
  and current_setting('studio_las.lifecycle_erasure',true)='approved_retention_or_erasure' then
  return old;
 end if;
 raise exception 'training source history is append-only; append an attributed correction' using errcode='23514';
end $$;
create trigger training_execution_immutable before update or delete on public.guidance_training_executions for each row execute function private.training_immutable();
create trigger training_checkpoint_immutable before update or delete on public.guidance_training_checkpoints for each row execute function private.training_immutable();
create trigger training_decision_immutable before update or delete on public.guidance_training_decisions for each row execute function private.training_immutable();

create function private.training_spec_write() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if current_user<>pg_get_userbyid((select relowner from pg_class where oid='public.home_plans'::regclass))
  and ((tg_op='INSERT' and new.training_spec<>'{}'::jsonb) or (tg_op='UPDATE' and new.training_spec is distinct from old.training_spec)) then
  raise exception 'training draft requires its controlled operation' using errcode='42501'; end if;
 if new.training_spec<>'{}'::jsonb then
  if new.training_spec->'exerciseSnapshot'->>'id' is distinct from new.exercise_id::text then
   raise exception 'exercise reference must match its exact reviewed instruction snapshot' using errcode='23514'; end if;
  if new.video_url is not null and (
   new.training_spec->'exerciseSnapshot'->>'videoReview' is distinct from 'reviewed'
   or new.training_spec->'exerciseSnapshot'->>'rightsStatus' is distinct from 'confirmed'
   or new.video_url is distinct from new.training_spec->'exerciseSnapshot'->>'approvedVideoUrl'
  ) then
   raise exception 'unreviewed or unconfirmed video cannot enter a training assignment' using errcode='23514'; end if;
 end if;
 return new;
end $$;
create trigger guidance_item_05_training_spec before insert or update on public.home_plan_items for each row execute function private.training_spec_write();

do $$ declare t text; begin
 foreach t in array array['guidance_training_executions','guidance_training_checkpoints','guidance_training_decisions'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('alter table public.%I force row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy training_owner_read on public.%I for select to authenticated using (private.is_trainer() and private.trainer_owns_client(client_id) and private.trainer_mfa_satisfied())',t);
 end loop;
end $$;
create policy training_client_execution_read on public.guidance_training_executions for select to authenticated
 using(private.is_client() and private.client_can_access_client(client_id) and source_actor_type='client' and source_actor_id=private.current_profile_id());
create policy training_client_checkpoint_read on public.guidance_training_checkpoints for select to authenticated
 using(private.is_client() and private.client_can_access_client(client_id) and source_actor_type='client' and source_actor_id=private.current_profile_id());

create function private.training_program_snapshot(p_plan_id uuid) returns jsonb
language sql stable security invoker set search_path=pg_catalog,public as $$
 select jsonb_build_object('plan',jsonb_build_object('id',p.id,'client_id',p.client_id,'title',p.title,'focus',p.focus,
  'instructions',p.instructions,'frequency',p.frequency,'duration',p.duration,'guidance_channel',p.guidance_channel,
  'status',p.status,'release_version',p.release_version,'content_revision',p.content_revision,'published_at',p.published_at,
  'approved_at',p.approved_at,'training_units',p.training_units),
  'items',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'home_plan_id',i.home_plan_id,'exercise_id',i.exercise_id,
   'name',i.name,'dosage',i.dosage,'frequency',i.frequency,'client_cue',i.client_cue,'stop_criteria',i.stop_criteria,
   'video_url',i.video_url,'sort_order',i.sort_order,'training_spec',i.training_spec) order by i.sort_order,i.id)
   from public.home_plan_items i where i.home_plan_id=p.id and i.client_id=p.client_id and i.status='active' and i.deleted_at is null),'[]'::jsonb))
 from public.home_plans p where p.id=p_plan_id and p.deleted_at is null;
$$;

create function public.guidance_training_program(p_home_plan_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype; v_start jsonb; v_allowed boolean; v_plan_ok boolean;
begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'program unavailable' using errcode='P0002'; end if;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 v_start:=private.guidance_start_state(p.client_id);
 v_allowed:=coalesce((v_start->>'allowed')::boolean,false);
 v_plan_ok:=p.status='active' and p.published_at is not null and p.approved_at is not null and p.withdrawn_at is null and private.guidance_plan_currently_qualified(p);
 return private.training_program_snapshot(p_home_plan_id) || jsonb_build_object(
  'guidanceStoppedByQualification', p.status='active' and not v_allowed,
  'guidanceRequiresTrainerConfirmation', p.status='active' and p.published_at is not null and p.approved_at is not null and p.withdrawn_at is null and v_allowed and not v_plan_ok
 );
end $$;

create function private.training_pwd_version_hash(p_session public.sessions) returns text
language sql immutable security invoker set search_path=pg_catalog as $$
 select encode(
  pg_catalog.sha256(convert_to(
   jsonb_build_object(
    'id',p_session.id,
    'date',p_session.date,
    'session_type',p_session.session_type,
    'trainer_decision',btrim(coalesce(p_session.trainer_decision,'')),
    'trainer_observation',btrim(coalesce(p_session.trainer_observation,'')),
    'client_summary',btrim(coalesce(p_session.client_summary,'')),
    'client_next_step',btrim(coalesce(p_session.client_next_step,'')),
    'created_at',p_session.created_at,
    'updated_at',p_session.updated_at
   )::text,
   'UTF8'
  )),
  'hex'
 );
$$;

create function private.guidance_start_state(p_client_id uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public,private as $$
declare pwd public.sessions%rowtype; norm text; v_hash text;
begin
 if p_client_id is null then
  return jsonb_build_object('required',true,'allowed',false,'reason','pwd_required','decisionClass',null,'pwdSessionId',null,'pwdVersionHash',null,'message','Najpierw wybierz kartę klienta.');
 end if;
 select * into pwd from public.sessions
 where client_id=p_client_id and session_type='pwd' and deleted_at is null
 order by date desc,created_at desc,id desc limit 1;
 if not found then
  return jsonb_build_object('required',true,'allowed',false,'reason','pwd_required','decisionClass',null,'pwdSessionId',null,'pwdVersionHash',null,
   'message','Przed przygotowaniem lub udostępnieniem wskazówek wymagana jest aktualna kwalifikująca decyzja pierwszej wizyty diagnostycznej (START).');
 end if;
 v_hash:=private.training_pwd_version_hash(pwd);
 norm:=lower(btrim(coalesce(pwd.trainer_decision,'')));
 if norm in ('dalsze prowadzenie','continue_guidance','start') then
  return jsonb_build_object('required',true,'allowed',true,'reason','pwd_allows_start','decisionClass','START','pwdSessionId',pwd.id,'pwdVersionHash',v_hash,
   'message','Aktualna pierwsza wizyta diagnostyczna potwierdza kwalifikację do prowadzenia.');
 end if;
 if norm in ('dodatkowe wyjaśnienie lub obserwacja','przygotowanie wskazówki później','clarify_or_observe','prepare_guidance_later','start_conditional') then
  return jsonb_build_object('required',true,'allowed',false,'reason','pwd_defers_start','decisionClass','START_CONDITIONAL','pwdSessionId',pwd.id,'pwdVersionHash',v_hash,
   'message','Decyzja warunkowa PWD wstrzymuje prowadzenie do czasu jawnego potwierdzenia warunków i decyzji o dalszym prowadzeniu.');
 end if;
 if norm in ('odroczenie decyzji lub skierowanie dalej','defer_or_refer','defer_consult','not_this_product') then
  return jsonb_build_object('required',true,'allowed',false,'reason','pwd_defers_start','decisionClass','DEFER_CONSULT','pwdSessionId',pwd.id,'pwdVersionHash',v_hash,
   'message','Aktualna decyzja PWD odracza prowadzenie lub kieruje poza ten proces i nie otwiera wskazówek.');
 end if;
 return jsonb_build_object('required',true,'allowed',false,'reason','pwd_required','decisionClass',null,'pwdSessionId',pwd.id,'pwdVersionHash',v_hash,
  'message','Aktualna decyzja PWD nie potwierdza kwalifikacji do prowadzenia.');
end $$;

create function private.guidance_plan_currently_qualified(p_plan public.home_plans) returns boolean
language plpgsql stable security invoker set search_path=pg_catalog,public,private as $$
declare v_start jsonb;
begin
 if p_plan.id is null or p_plan.status<>'active' or p_plan.approved_at is null or p_plan.published_at is null
  or p_plan.withdrawn_at is not null or p_plan.deleted_at is not null
  or p_plan.qualification_invalidated_at is not null then
  return false;
 end if;
 v_start:=private.guidance_start_state(p_plan.client_id);
 if coalesce((v_start->>'allowed')::boolean,false) is not true then
  return false;
 end if;
 return p_plan.qualified_pwd_session_id is not null
  and p_plan.qualified_pwd_version_hash is not null
  and p_plan.qualified_pwd_session_id=(v_start->>'pwdSessionId')::uuid
  and p_plan.qualified_pwd_version_hash=(v_start->>'pwdVersionHash');
end $$;

create or replace function private.first_guidance_start_state(p_client_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select private.guidance_start_state(p_client_id);
$$;

create or replace function private.require_first_guidance_start(p_client_id uuid) returns void
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare state jsonb;
begin
 state:=private.guidance_start_state(p_client_id);
 if coalesce((state->>'allowed')::boolean,false) is not true then
  raise exception '%',coalesce(state->>'message','kwalifikacja PWD wymagana') using errcode='23514';
 end if;
end $$;

create or replace function private.guard_first_guidance_start() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,private as $$
begin
 -- A revocation marker is metadata, including while the current PWD blocks START.
 -- guard_guidance_plan separately reserves lifecycle metadata for controlled code.
 if tg_op='UPDATE' and old.qualification_invalidated_at is null
  and new.qualification_invalidated_at is not null
  and (to_jsonb(new)-array['qualification_invalidated_at','updated_at'])
   is not distinct from (to_jsonb(old)-array['qualification_invalidated_at','updated_at']) then
  return new;
 end if;
 if tg_op='INSERT' or (new.status<>'archived' and new.withdrawn_at is null and new.deleted_at is null) then
  perform private.require_first_guidance_start(new.client_id);
 end if;
 return new;
end $$;

create or replace function public.client_portal_snapshot() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare v_snapshot jsonb; v_client_id uuid; v_start jsonb; v_plan public.home_plans%rowtype; v_allowed boolean; v_plan_ok boolean;
begin
 if auth.uid() is null or not private.is_client() then raise exception 'client authentication required' using errcode='42501'; end if;
 v_snapshot:=private.client_portal_snapshot();
 select cu.client_id into v_client_id from public.client_users cu join public.clients c on c.id=cu.client_id
 where cu.user_id=private.current_profile_id() and cu.status='active' and c.status='active' and c.deleted_at is null limit 1;
 v_start:=private.guidance_start_state(v_client_id);
 v_allowed:=coalesce((v_start->>'allowed')::boolean,false);
 v_snapshot:=v_snapshot || jsonb_build_object('questionnaires',public.client_questionnaire_assignments(),'contactRequests',public.client_contact_requests());
 select * into v_plan from public.home_plans where client_id=v_client_id and status='active' and published_at is not null and approved_at is not null and withdrawn_at is null and deleted_at is null order by published_at desc limit 1;
 v_plan_ok:=v_allowed and (v_plan.id is null or private.guidance_plan_currently_qualified(v_plan));
 if not v_allowed or (v_plan.id is not null and not v_plan_ok) then
  return v_snapshot || jsonb_build_object(
   'homePlan',null,
   'guidanceCurrent',false,
   'guidanceStoppedByQualification',not v_allowed,
   'guidanceRequiresTrainerConfirmation',v_allowed and v_plan.id is not null and not v_plan_ok
  );
 end if;
 return v_snapshot || jsonb_build_object('guidanceCurrent',true,'guidanceStoppedByQualification',false,'guidanceRequiresTrainerConfirmation',false);
end $$;

create function public.current_guidance_training() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private,auth as $$
declare client uuid; p public.home_plans%rowtype; start_state jsonb; v_allowed boolean;
begin
 if auth.uid() is null or not private.is_client() then raise exception 'client authentication required' using errcode='42501'; end if;
 select cu.client_id into client from public.client_users cu join public.clients c on c.id=cu.client_id
 where cu.user_id=private.current_profile_id() and cu.status='active' and c.status='active' and c.deleted_at is null;
 if client is null or not private.client_can_access_client(client) then raise exception 'client access denied' using errcode='42501'; end if;
 start_state:=private.guidance_start_state(client);
 v_allowed:=coalesce((start_state->>'allowed')::boolean,false);
 if not v_allowed then
  return jsonb_build_object('plan',null,'items','[]'::jsonb,'guidanceStoppedByQualification',true,'guidanceRequiresTrainerConfirmation',false);
 end if;
 select * into p from public.home_plans where client_id=client and status='active' and published_at is not null
  and approved_at is not null and withdrawn_at is null and deleted_at is null and jsonb_array_length(training_units)>0;
 if not found then
  return jsonb_build_object('plan',null,'items','[]'::jsonb,'guidanceStoppedByQualification',false,'guidanceRequiresTrainerConfirmation',false);
 end if;
 if not private.guidance_plan_currently_qualified(p) then
  return jsonb_build_object('plan',null,'items','[]'::jsonb,'guidanceStoppedByQualification',false,'guidanceRequiresTrainerConfirmation',true);
 end if;
 return private.training_program_snapshot(p.id) || jsonb_build_object('guidanceStoppedByQualification',false,'guidanceRequiresTrainerConfirmation',false);
end $$;

create function public.save_guidance_training_draft(p_home_plan_id uuid,p_expected_revision integer,p_units jsonb,p_items jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype; u jsonb; i jsonb; spec jsonb; v jsonb; vk text;
 identity uuid; exercise uuid; v_use_video boolean; v_base_snap jsonb; v_item_video text;
 v_var_ex_id uuid; v_var_use_video boolean; v_var_snap jsonb; v_keep_ids uuid[];
begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'program unavailable' using errcode='P0002'; end if;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 perform 1 from public.clients where id=p.client_id for update;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 perform private.require_first_guidance_start(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null for update;
 if p.status<>'draft' or p.approved_at is not null then raise exception 'create a new unapproved Guidance draft' using errcode='23514'; end if;
 if p_expected_revision is distinct from p.content_revision then raise exception 'draft revision changed; reload' using errcode='40001'; end if;
 if jsonb_typeof(p_units) is distinct from 'array' or jsonb_array_length(p_units) not between 1 and 30
  or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 0 and 300 then
  raise exception 'bounded units and items required' using errcode='22023'; end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(p_units) x)<>jsonb_array_length(p_units)
  or (select count(distinct x->>'id') from jsonb_array_elements(p_items) x)<>jsonb_array_length(p_items) then
  raise exception 'unique unit and item identities required' using errcode='22023'; end if;
 for u in select * from jsonb_array_elements(p_units) loop
  perform private.training_object(u,array['id','label','form','when','setting','executionContext'],array['id','label','form','when','setting','executionContext']);
  if exists(select 1 from jsonb_each(u) f where jsonb_typeof(f.value) is distinct from 'string')
   or length(btrim(coalesce(u->>'id',''))) not between 1 and 80 or length(btrim(coalesce(u->>'label',''))) not between 1 and 200
   or length(btrim(coalesce(u->>'when',''))) not between 1 and 500 or not coalesce(u->>'form' in ('practice','micro','full'),false)
   or not coalesce(u->>'executionContext' in ('independent','coached'),false) or length(coalesce(u->>'setting','')) not between 1 and 100 then
   raise exception 'unit name, form and individual context required' using errcode='22023'; end if;
 end loop;
 v_keep_ids:=coalesce((select array_agg((x->>'id')::uuid) from jsonb_array_elements(p_items) x),'{}'::uuid[]);
 delete from public.home_plan_items where home_plan_id=p.id and client_id=p.client_id and not(id=any(v_keep_ids));
 update public.home_plans set training_units=p_units,updated_at=now() where id=p.id;
 for i in select * from jsonb_array_elements(p_items) loop
  perform private.training_object(i,array['id','unitId','exerciseId','name','dosage','frequency','clientCue','stopCriteria','videoUrl','useVideo','sortOrder','trainingSpec'],array['id','unitId','exerciseId','name','dosage','clientCue','stopCriteria','trainingSpec']);
  if exists(select 1 from jsonb_each(i) f where f.key in ('id','unitId','exerciseId','name','dosage','clientCue','stopCriteria')
   and jsonb_typeof(f.value) is distinct from 'string')
   or (i ? 'frequency' and jsonb_typeof(i->'frequency') not in ('string','null'))
   or (i ? 'useVideo' and jsonb_typeof(i->'useVideo') is distinct from 'boolean')
   or (i ? 'sortOrder' and (jsonb_typeof(i->'sortOrder') is distinct from 'number' or not coalesce(i->>'sortOrder' ~ '^[0-9]{1,4}$',false))) then
   raise exception 'typed training action fields required' using errcode='22023'; end if;
  identity:=(i->>'id')::uuid; exercise:=nullif(i->>'exerciseId','')::uuid;
  if exists(select 1 from public.home_plan_items where id=identity and (home_plan_id<>p.id or client_id<>p.client_id)) then
   raise exception 'item belongs to another program' using errcode='42501'; end if;
  if not exists(select 1 from jsonb_array_elements(p_units) unit_value where unit_value->>'id'=i->>'unitId') then raise exception 'unit must belong to this program' using errcode='22023'; end if;
  if length(btrim(coalesce(i->>'name',''))) not between 1 and 200 or length(btrim(coalesce(i->>'dosage',''))) not between 1 and 4000
   or length(btrim(coalesce(i->>'clientCue',''))) not between 1 and 4000 or length(btrim(coalesce(i->>'stopCriteria',''))) not between 1 and 4000
   or length(coalesce(i->>'frequency',''))>500 then raise exception 'instruction, purpose, dose and boundary required' using errcode='22023'; end if;
  v_use_video:=coalesce((i->>'useVideo')::boolean,false);
  v_base_snap:=private.training_exercise_snapshot(exercise,v_use_video);
  v_item_video:=case when v_use_video then v_base_snap->>'approvedVideoUrl' else null end;
  spec:=((i->'trainingSpec')-'exerciseSnapshot')||jsonb_build_object('unitId',i->>'unitId');
  spec:=jsonb_set(spec,'{exerciseSnapshot}',v_base_snap);
  for vk,v in select * from jsonb_each(coalesce(spec->'variants','{}'::jsonb)) loop
   v:=v-'exerciseSnapshot'-'videoUrl';
   v_var_use_video:=coalesce((v->>'useVideo')::boolean,false);
   v_var_ex_id:=nullif(btrim(coalesce(v->>'exerciseId','')),'')::uuid;
   if v_var_ex_id is not null then
    v_var_snap:=private.training_exercise_snapshot(v_var_ex_id,v_var_use_video);
    v:=v||jsonb_build_object('exerciseSnapshot',v_var_snap);
    if v_var_use_video then v:=v||jsonb_build_object('videoUrl',v_var_snap->>'approvedVideoUrl'); end if;
   elsif v_var_use_video then
    if vk='substitute' then
     raise exception 'substitute variant requires its own reviewed exercise and video; base video cannot be inherited' using errcode='23514';
    end if;
    v_var_snap:=private.training_exercise_snapshot(exercise,true);
    v:=v||jsonb_build_object('exerciseSnapshot',v_var_snap,'videoUrl',v_var_snap->>'approvedVideoUrl');
   end if;
   if (vk='substitute' or (v_var_ex_id is not null and v_var_ex_id<>exercise)) and not(v ? 'inheritBaseCue') then
    v:=v||jsonb_build_object('inheritBaseCue',false);
   end if;
   spec:=jsonb_set(spec,array['variants',vk],v);
  end loop;
  perform private.training_validate_spec(spec);
  insert into public.home_plan_items(id,home_plan_id,client_id,exercise_id,name,dosage,frequency,client_cue,stop_criteria,video_url,sort_order,status,training_spec)
  values(identity,p.id,p.client_id,exercise,btrim(i->>'name'),i->>'dosage',nullif(i->>'frequency',''),i->>'clientCue',i->>'stopCriteria',v_item_video,
   coalesce((i->>'sortOrder')::integer,0),'active',spec)
  on conflict(id) do update set exercise_id=excluded.exercise_id,name=excluded.name,dosage=excluded.dosage,frequency=excluded.frequency,
   client_cue=excluded.client_cue,stop_criteria=excluded.stop_criteria,video_url=excluded.video_url,sort_order=excluded.sort_order,training_spec=excluded.training_spec;
 end loop;
 return private.training_program_snapshot(p.id);
end $$;

create function private.training_validate_release_items(p_plan public.home_plans) returns void
language plpgsql stable security invoker set search_path=pg_catalog,public,private as $$
declare i public.home_plan_items%rowtype; ex public.exercises%rowtype;
 vk text; v jsonb; v_var_ex_id uuid; ex_var public.exercises%rowtype;
 v_var_snap jsonb; v_var_video text;
begin
 if jsonb_array_length(p_plan.training_units)=0 then return; end if;
 if exists(select 1 from jsonb_array_elements(p_plan.training_units) u where not exists(
  select 1 from public.home_plan_items assigned where assigned.home_plan_id=p_plan.id and assigned.client_id=p_plan.client_id and assigned.status='active' and assigned.deleted_at is null
  and assigned.training_spec->>'unitId'=u->>'id')) then raise exception 'every included training unit requires an active instruction' using errcode='23514'; end if;
 for i in select * from public.home_plan_items where home_plan_id=p_plan.id and status='active' and deleted_at is null loop
  perform private.training_validate_spec(i.training_spec);
  if not exists(select 1 from jsonb_array_elements(p_plan.training_units) u where u->>'id'=i.training_spec->>'unitId')
   or i.training_spec->'exerciseSnapshot'->>'instructionReview' is distinct from 'reviewed'
   or i.training_spec->'exerciseSnapshot'->>'id' is distinct from i.exercise_id::text then
   raise exception 'exact reviewed exercise and unit required' using errcode='23514'; end if;
  select * into ex from public.exercises where id=i.exercise_id and deleted_at is null and quality_status='reviewed'
   and ((catalog_id is not null and text_review_status='reviewed' and text_reviewed_hash is not null and text_reviewed_hash=content_sha256)
    or (catalog_id is null and text_review_status<>'rejected'));
  if not found or nullif(btrim(ex.client_instruction),'') is null
   or (i.training_spec->'exerciseSnapshot'->>'textReviewedHash' is not null
    and ex.text_reviewed_hash is distinct from i.training_spec->'exerciseSnapshot'->>'textReviewedHash')
   or (i.training_spec->'exerciseSnapshot' ? 'contentRevision'
    and ex.content_revision is distinct from (i.training_spec->'exerciseSnapshot'->>'contentRevision')::integer) then
   raise exception 'exercise instruction review is stale or revoked; refresh draft before approval' using errcode='23514'; end if;
  if i.video_url is not null and (
   i.training_spec->'exerciseSnapshot'->>'videoReview' is distinct from 'reviewed'
   or i.training_spec->'exerciseSnapshot'->>'rightsStatus' is distinct from 'confirmed'
   or i.video_url is distinct from i.training_spec->'exerciseSnapshot'->>'approvedVideoUrl'
   or ex.video_review_status is distinct from 'reviewed'
   or ex.rights_status is distinct from 'confirmed'
   or ex.approved_video_url is distinct from i.video_url
   or ex.video_reviewed_for_revision is distinct from ex.content_revision
   or (ex.content_sha256 is not null and ex.video_reviewed_for_hash is distinct from ex.content_sha256)
  ) then
   raise exception 'exact reviewed video and confirmed rights required before release' using errcode='23514'; end if;
  for vk,v in select * from jsonb_each(coalesce(i.training_spec->'variants','{}'::jsonb)) loop
   v_var_ex_id:=coalesce(nullif(btrim(coalesce(v->>'exerciseId','')),'')::uuid,i.exercise_id);
   select * into ex_var from public.exercises where id=v_var_ex_id and deleted_at is null and quality_status='reviewed'
    and ((catalog_id is not null and text_review_status='reviewed' and text_reviewed_hash is not null and text_reviewed_hash=content_sha256)
     or (catalog_id is null and text_review_status<>'rejected'));
   if not found or nullif(btrim(ex_var.client_instruction),'') is null then
    raise exception 'variant exercise instruction review is stale or revoked' using errcode='23514'; end if;
   if v ? 'exerciseSnapshot' then
    v_var_snap:=v->'exerciseSnapshot';
    if v_var_snap->>'id' is distinct from v_var_ex_id::text
     or v_var_snap->>'instructionReview' is distinct from 'reviewed'
     or (v_var_snap->>'textReviewedHash' is not null and ex_var.text_reviewed_hash is distinct from v_var_snap->>'textReviewedHash')
     or (v_var_snap ? 'contentRevision' and ex_var.content_revision is distinct from (v_var_snap->>'contentRevision')::integer) then
     raise exception 'variant exercise snapshot is stale or revoked; refresh draft' using errcode='23514'; end if;
   end if;
   v_var_video:=nullif(btrim(coalesce(v->>'videoUrl','')),'');
   if v_var_video is not null or coalesce((v->>'useVideo')::boolean,false) then
    if vk='substitute' and not(v ? 'exerciseId') then
     raise exception 'substitute variant requires its own reviewed exercise video' using errcode='23514'; end if;
    if v_var_video is null
     or not(v ? 'exerciseSnapshot')
     or v->'exerciseSnapshot'->>'videoReview' is distinct from 'reviewed'
     or v->'exerciseSnapshot'->>'rightsStatus' is distinct from 'confirmed'
     or v_var_video is distinct from v->'exerciseSnapshot'->>'approvedVideoUrl'
     or ex_var.video_review_status is distinct from 'reviewed'
     or ex_var.rights_status is distinct from 'confirmed'
     or ex_var.approved_video_url is distinct from v_var_video
     or ex_var.video_reviewed_for_revision is distinct from ex_var.content_revision
     or (ex_var.content_sha256 is not null and ex_var.video_reviewed_for_hash is distinct from ex_var.content_sha256) then
     raise exception 'variant video or rights qualification is stale or revoked' using errcode='23514'; end if;
   end if;
  end loop;
 end loop;
end $$;

create or replace function private.guard_guidance_plan() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $$
declare
 privileged boolean := current_user=pg_get_userbyid((select relowner from pg_class where oid='public.home_plans'::regclass));
 meta text[]:=array['updated_at','status','delivery_status','delivery_recorded_at','withdrawn_at','withdrawn_by','withdrawal_reason','superseded_by_home_plan_id','published_at','published_by','release_version','supersedes_home_plan_id','approved_at','approved_by','content_revision','qualified_pwd_session_id','qualified_pwd_version_hash','qualification_invalidated_at','qualified_at','qualified_by'];
begin
 if tg_op='DELETE' then
  if old.approved_at is not null or old.published_at is not null then
   raise exception 'approved guidance history cannot be deleted' using errcode='23514';
  end if;
  return old;
 end if;
 if tg_op='INSERT' then
  if not privileged and (new.status<>'draft' or new.published_at is not null
    or new.approved_at is not null or new.approved_by is not null or new.published_by is not null
    or new.withdrawn_at is not null or new.withdrawn_by is not null or new.withdrawal_reason is not null
    or new.delivery_status<>'pending' or new.delivery_recorded_at is not null
    or new.release_version<>1 or new.content_revision<>1 or new.draft_source_id is not null
    or new.supersedes_home_plan_id is not null or new.superseded_by_home_plan_id is not null
    or new.qualified_pwd_session_id is not null or new.qualified_pwd_version_hash is not null
    or new.qualification_invalidated_at is not null or new.qualified_at is not null or new.qualified_by is not null) then
   raise exception 'guidance lifecycle requires a controlled operation' using errcode='42501';
  end if;
  return new;
 end if;
 if new.id<>old.id or new.client_id<>old.client_id or new.created_at<>old.created_at
    or new.draft_source_id is distinct from old.draft_source_id then
  raise exception 'guidance identity is immutable' using errcode='23514';
 end if;
 if not privileged and
   (to_jsonb(new)-array['title','focus','frequency','duration','instructions','guidance_channel','updated_at','deleted_at'])
   is distinct from
   (to_jsonb(old)-array['title','focus','frequency','duration','instructions','guidance_channel','updated_at','deleted_at']) then
  raise exception 'guidance lifecycle requires a controlled operation' using errcode='42501';
 end if;
 if old.approved_at is not null or old.published_at is not null then
  if (to_jsonb(new)-meta) is distinct from (to_jsonb(old)-meta) then
   raise exception 'approved content is immutable; create a new draft' using errcode='23514';
  end if;
  if new.approved_at is distinct from old.approved_at or new.approved_by is distinct from old.approved_by
     or new.content_revision<>old.content_revision then
   raise exception 'approval identity is immutable' using errcode='23514';
  end if;
  if old.published_at is not null and (new.published_at is distinct from old.published_at
    or new.published_by is distinct from old.published_by or new.release_version<>old.release_version
    or new.supersedes_home_plan_id is distinct from old.supersedes_home_plan_id) then
   raise exception 'publication identity is immutable' using errcode='23514';
  end if;
 elsif (to_jsonb(new)-meta) is distinct from (to_jsonb(old)-meta) then
  new.content_revision:=old.content_revision+1;
 end if;
 return new;
end $$;

create function private.training_release_guard() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public,private as $$
begin
 if jsonb_array_length(new.training_units)=0 then return new; end if;
 if (old.approved_at is null and new.approved_at is not null) or (old.published_at is null and new.published_at is not null) then
  perform private.require_first_guidance_start(new.client_id);
  perform private.training_validate_release_items(new);
 end if;
 return new;
end $$;
create trigger guidance_training_release_guard before update on public.home_plans for each row execute function private.training_release_guard();

create or replace function public.approve_home_plan_guidance(p_home_plan_id uuid,p_expected_revision integer)
returns public.home_plans language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype; v_start jsonb;
begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'guidance unavailable' using errcode='P0002'; end if;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 perform 1 from public.clients where id=p.client_id for update;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null for update;
 if not found then raise exception 'guidance unavailable' using errcode='P0002'; end if;
 if p_expected_revision is null or p.content_revision<>p_expected_revision then
  raise exception 'guidance changed; reload and review before approval' using errcode='40001'; end if;
 perform private.validate_guidance_set(p.id);
 v_start:=private.guidance_start_state(p.client_id);
 if coalesce((v_start->>'allowed')::boolean,false) is not true then
  raise exception '%',coalesce(v_start->>'message','kwalifikacja PWD wymagana') using errcode='23514'; end if;
 if p.approved_at is not null then
  if p.qualification_invalidated_at is null and p.qualified_pwd_session_id=(v_start->>'pwdSessionId')::uuid and p.qualified_pwd_version_hash=(v_start->>'pwdVersionHash') then
   return p;
  end if;
  raise exception 'approved draft was bound to an earlier PWD version; create a new draft under current START' using errcode='23514';
 end if;
 update public.home_plans set
  approved_at=now(),
  approved_by=private.current_profile_id(),
  qualified_pwd_session_id=(v_start->>'pwdSessionId')::uuid,
  qualified_pwd_version_hash=(v_start->>'pwdVersionHash'),
  qualification_invalidated_at=null,
  qualified_at=now(),
  qualified_by=private.current_profile_id()
 where id=p.id returning * into p;
 return p;
end $$;

create or replace function public.publish_home_plan_guidance(p_home_plan_id uuid)
returns public.home_plans language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype; previous public.home_plans%rowtype; next_version integer; source_client uuid; v_start jsonb;
begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'guidance unavailable' using errcode='P0002'; end if;
 source_client:=p.client_id;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 perform 1 from public.clients where id=p.client_id for update;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null for update;
 if not found or p.client_id is distinct from source_client then
  raise exception 'guidance unavailable' using errcode='P0002'; end if;
 perform private.validate_guidance_set(p.id);
 if p.approved_at is null or p.approved_by is null then
  raise exception 'exact guidance approval required before separate publication' using errcode='23514'; end if;
 v_start:=private.guidance_start_state(p.client_id);
 if coalesce((v_start->>'allowed')::boolean,false) is not true then
  raise exception '%',coalesce(v_start->>'message','kwalifikacja PWD wymagana') using errcode='23514'; end if;
 if p.qualification_invalidated_at is not null
  or p.qualified_pwd_session_id is distinct from (v_start->>'pwdSessionId')::uuid
  or p.qualified_pwd_version_hash is distinct from (v_start->>'pwdVersionHash') then
  raise exception 'guidance approval bound to an earlier PWD version; approve a successor under current START' using errcode='23514'; end if;
 select * into previous from public.home_plans where client_id=p.client_id
  and status='active' and deleted_at is null for update;
 if found and previous.guidance_channel in ('paper','hybrid')
  and previous.delivery_status is distinct from 'paper_retirement_confirmed' then
  raise exception 'paper or hybrid guidance retirement must be confirmed before replacement' using errcode='23514'; end if;
 select coalesce(max(release_version),0)+1 into next_version from public.home_plans
  where client_id=p.client_id and published_at is not null;
 if previous.id is not null then
  update public.home_plans set status='archived',superseded_by_home_plan_id=p.id,
   withdrawn_at=now(),withdrawn_by=private.current_profile_id(),withdrawal_reason='Replaced by a separately approved release'
   where id=previous.id;
 end if;
 update public.home_plans set status='active',published_at=now(),published_by=private.current_profile_id(),
  release_version=next_version,supersedes_home_plan_id=previous.id,
  delivery_status=case when guidance_channel in ('paper','hybrid') then 'paper_retirement_unresolved' else 'pending' end
  where id=p.id returning * into p;
 update public.home_plan_items set published_at=now() where home_plan_id=p.id
  and client_id=p.client_id and status='active' and deleted_at is null;
 return p;
end $$;

create function public.confirm_home_plan_qualification(p_home_plan_id uuid,p_expected_release_version integer default null)
returns public.home_plans language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype; v_start jsonb;
begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'guidance unavailable' using errcode='P0002'; end if;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 perform 1 from public.clients where id=p.client_id and deleted_at is null for update;
 perform private.require_trainer_aal2_for_guidance(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null for update;
 if not found or p.status<>'active' or p.approved_at is null or p.published_at is null or p.withdrawn_at is not null then
  raise exception 'only active published guidance can be re-confirmed' using errcode='23514'; end if;
 if p_expected_release_version is not null and p.release_version is distinct from p_expected_release_version then
  raise exception 'guidance release version changed; reload' using errcode='40001'; end if;
 v_start:=private.guidance_start_state(p.client_id);
 if coalesce((v_start->>'allowed')::boolean,false) is not true then
  raise exception '%',coalesce(v_start->>'message','kwalifikacja PWD wymagana') using errcode='23514'; end if;
 perform private.training_validate_release_items(p);
 update public.home_plans set
  qualified_pwd_session_id=(v_start->>'pwdSessionId')::uuid,
  qualified_pwd_version_hash=(v_start->>'pwdVersionHash'),
  qualification_invalidated_at=null,
  qualified_at=now(),
  qualified_by=private.current_profile_id()
 where id=p.id returning * into p;
 return p;
end $$;

-- Sticky loss of qualification: reverting chronology cannot revive a binding.
-- Reuses the existing sessions and the client lock acquired by
-- sessions_first_guidance_lock; ordinary Review sessions never invalidate it.
create function private.invalidate_guidance_pwd_binding() returns trigger
language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare old_client uuid; new_client uuid; client uuid; state jsonb;
begin
 if tg_op<>'INSERT' and old.session_type='pwd' then old_client:=old.client_id; end if;
 if tg_op<>'DELETE' and new.session_type='pwd' then new_client:=new.client_id; end if;
 for client in select distinct x from unnest(array[old_client,new_client]) x where x is not null order by x loop
  state:=private.guidance_start_state(client);
  update public.home_plans p set qualification_invalidated_at=clock_timestamp()
  where p.client_id=client and p.deleted_at is null and p.withdrawn_at is null
   and p.qualification_invalidated_at is null and p.qualified_pwd_session_id is not null
   and (coalesce((state->>'allowed')::boolean,false) is not true
    or p.qualified_pwd_session_id is distinct from (state->>'pwdSessionId')::uuid
    or p.qualified_pwd_version_hash is distinct from (state->>'pwdVersionHash'));
 end loop;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function private.invalidate_guidance_pwd_binding() from public,anon,authenticated;
create trigger sessions_guidance_pwd_invalidation after insert or update or delete on public.sessions
 for each row execute function private.invalidate_guidance_pwd_binding();

-- Preserve the existing clone workflow and exact item snapshots in the new draft.
create or replace function public.clone_home_plan_guidance(p_home_plan_id uuid) returns public.home_plans
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype; result public.home_plans%rowtype; client uuid;
begin
 select client_id into client from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'guidance unavailable' using errcode='P0002'; end if;
 perform private.require_trainer_aal2_for_guidance(client);
 perform 1 from public.clients where id=client and deleted_at is null for update;
 perform private.require_trainer_aal2_for_guidance(client);
 perform private.require_first_guidance_start(client);
 select * into p from public.home_plans where id=p_home_plan_id and client_id=client and deleted_at is null for update;
 if not found then raise exception 'guidance unavailable' using errcode='P0002'; end if;
 insert into public.home_plans(client_id,title,focus,frequency,duration,instructions,guidance_channel,status,draft_source_id,training_units)
 values(p.client_id,p.title,p.focus,p.frequency,p.duration,p.instructions,p.guidance_channel,'draft',p.id,p.training_units) returning * into result;
 insert into public.home_plan_items(home_plan_id,client_id,exercise_id,name,category,region,dosage,frequency,client_cue,stop_criteria,video_url,status,sort_order,trainer_note,training_spec)
 select result.id,result.client_id,exercise_id,name,category,region,dosage,frequency,client_cue,stop_criteria,video_url,'active',sort_order,trainer_note,training_spec
 from public.home_plan_items where home_plan_id=p.id and status='active' and deleted_at is null;
 select * into result from public.home_plans where id=result.id;
 return result;
end $$;

create function private.training_execution_result(p_execution_id uuid,p_trainer boolean) returns jsonb
language sql stable security invoker set search_path=pg_catalog,public as $$
 select to_jsonb(e)||jsonb_build_object(
  'revision',coalesce((select max(c.revision) from public.guidance_training_checkpoints c where c.execution_id=e.id),0),
  'status',coalesce((select c.status from public.guidance_training_checkpoints c where c.execution_id=e.id order by c.revision desc limit 1),'in_progress'),
  'latest_payload',(select c.payload from public.guidance_training_checkpoints c where c.execution_id=e.id order by c.revision desc limit 1),
  'checkpoints',coalesce((select jsonb_agg(to_jsonb(c) order by c.revision) from public.guidance_training_checkpoints c where c.execution_id=e.id),'[]'::jsonb),
  'decisions',case when p_trainer then coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at,d.id) from public.guidance_training_decisions d where d.execution_id=e.id),'[]'::jsonb) else '[]'::jsonb end)
 from public.guidance_training_executions e where e.id=p_execution_id;
$$;

create function public.start_guidance_training_execution(p_home_plan_id uuid,p_unit_id text,p_start_id uuid,p_session_id uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare p public.home_plans%rowtype; e public.guidance_training_executions%rowtype; actor text; snapshot jsonb;
begin
 select * into p from public.home_plans where id=p_home_plan_id and deleted_at is null;
 if not found then raise exception 'program unavailable' using errcode='P0002'; end if;
 actor:=private.training_require_actor(p.client_id);
 perform private.require_first_guidance_start(p.client_id);
 -- Access and active qualification are revalidated before replay or start.
 select * into e from public.guidance_training_executions where id=p_start_id;
 if found then
  if e.home_plan_id<>p.id or e.unit_id is distinct from p_unit_id or e.session_id is distinct from p_session_id
   or e.source_actor_id<>private.current_profile_id() then raise exception 'start identity conflict' using errcode='22023'; end if;
  return private.training_execution_result(e.id,actor='trainer');
 end if;
 perform 1 from public.clients where id=p.client_id for share;
 actor:=private.training_require_actor(p.client_id);
 perform private.require_first_guidance_start(p.client_id);
 select * into p from public.home_plans where id=p_home_plan_id and client_id=p.client_id for share;
 if p_start_id is null or not private.guidance_plan_currently_qualified(p)
  or not exists(select 1 from jsonb_array_elements(p.training_units) u where u->>'id'=p_unit_id) then
  raise exception 'current qualified and published unit required; trainer confirmation or successor needed' using errcode='23514'; end if;
 if not exists(select 1 from public.home_plan_items i where i.home_plan_id=p.id and i.client_id=p.client_id and i.status='active'
  and i.published_at is not null and i.deleted_at is null and i.training_spec->>'unitId'=p_unit_id
  and (i.training_spec->>'recordingLevel')::integer>0) then
  raise exception 'this unit does not request execution recording' using errcode='23514'; end if;
 if p_session_id is not null then
  if actor<>'trainer' or not exists(select 1 from public.sessions s where s.id=p_session_id and s.client_id=p.client_id and s.session_type='session' and s.deleted_at is null) then
   raise exception 'same-client trainer session required' using errcode='42501'; end if;
 end if;
 snapshot:=private.training_program_snapshot(p.id);
 insert into public.guidance_training_executions(id,client_id,home_plan_id,unit_id,session_id,source_actor_id,source_actor_type,release_version,content_revision,instruction_snapshot)
 values(p_start_id,p.client_id,p.id,p_unit_id,p_session_id,private.current_profile_id(),actor,p.release_version,p.content_revision,snapshot)
 on conflict(id) do nothing returning * into e;
 if not found then
  select * into e from public.guidance_training_executions where id=p_start_id;
  if e.home_plan_id<>p.id or e.unit_id is distinct from p_unit_id or e.session_id is distinct from p_session_id
   or e.source_actor_id<>private.current_profile_id() then raise exception 'start identity conflict' using errcode='22023'; end if;
 end if;
 return private.training_execution_result(e.id,actor='trainer');
end $$;

create function private.training_validate_payload(p_payload jsonb,p_execution public.guidance_training_executions) returns void
language plpgsql stable security invoker set search_path=pg_catalog,public,private as $$
declare result jsonb; item jsonb; spec jsonb; row jsonb; moment timestamptz; variant text; fields jsonb; level integer;
begin
 perform private.training_object(p_payload,array['status','occurredAt','items'],array['status','occurredAt','items']);
 if jsonb_typeof(p_payload->'status') is distinct from 'string' or not coalesce(p_payload->>'status' in ('in_progress','completed','stopped'),false)
  or jsonb_typeof(p_payload->'occurredAt') is distinct from 'string'
  or jsonb_typeof(p_payload->'items') is distinct from 'array' or jsonb_array_length(p_payload->'items')>300 or length(p_payload::text)>131072 then
  raise exception 'bounded execution payload and explicit status required' using errcode='22023'; end if;
 begin moment:=(p_payload->>'occurredAt')::timestamptz;
 exception when others then raise exception 'valid execution timestamp required' using errcode='22023'; end;
 if moment is null or moment<p_execution.started_at-interval '2 minutes' or moment>clock_timestamp()+interval '2 minutes' then
  raise exception 'execution time must match this started occurrence' using errcode='22023'; end if;
 if (select count(distinct r->>'itemId') from jsonb_array_elements(p_payload->'items') r)<>jsonb_array_length(p_payload->'items') then
  raise exception 'duplicate item result' using errcode='22023'; end if;
 for result in select * from jsonb_array_elements(p_payload->'items') loop
  perform private.training_object(result,array['itemId','variant','status','sets','note','clientEffortTranscribed'],array['itemId','variant','status']);
  if jsonb_typeof(result->'itemId') is distinct from 'string' or jsonb_typeof(result->'variant') is distinct from 'string'
   or (result ? 'clientEffortTranscribed' and jsonb_typeof(result->'clientEffortTranscribed') is distinct from 'boolean') then
   raise exception 'typed source context and effort attribution required' using errcode='22023'; end if;
  select x into item from jsonb_array_elements(p_execution.instruction_snapshot->'items') x
   where x->>'id'=result->>'itemId' and x->'training_spec'->>'unitId'=p_execution.unit_id;
  if not found then raise exception 'result must reference the exact started unit and item' using errcode='22023'; end if;
  spec:=item->'training_spec'; fields:=spec->'requestedFields'; level:=(spec->>'recordingLevel')::integer;
  if level=0 then raise exception 'no execution collection for level zero action' using errcode='22023'; end if;
  if jsonb_typeof(result->'status') is distinct from 'string' or not coalesce(result->>'status' in ('done_as_planned','changed_or_partial','stopped','not_done'),false) then
   raise exception 'explicit item response required' using errcode='22023'; end if;
  variant:=result->>'variant';
  if variant is null or (variant<>'standard' and not(spec->'variants' ? variant)) then raise exception 'only assigned variants can be performed' using errcode='22023'; end if;
  if result ? 'note' and (not(fields ? 'note') or jsonb_typeof(result->'note') is distinct from 'string' or length(btrim(result->>'note')) not between 1 and 500) then
   raise exception 'only requested bounded source notes allowed' using errcode='22023'; end if;
  if result ? 'sets' then
   if level<>2 or jsonb_typeof(result->'sets') is distinct from 'array' or jsonb_array_length(result->'sets')>100 then
    raise exception 'structured sets require recording level two' using errcode='22023'; end if;
   if result->>'status'='not_done' and jsonb_array_length(result->'sets')>0 then raise exception 'not done cannot contain performed sets' using errcode='22023'; end if;
   for row in select * from jsonb_array_elements(result->'sets') loop
    perform private.training_validate_set(row,false,fields);
    if row-array['kind','confirmed']='{}'::jsonb then raise exception 'empty set is not a reported value' using errcode='22023'; end if;
    if p_execution.source_actor_type='trainer' and (row ? 'rpe' or row ? 'rir') and result->'clientEffortTranscribed' is distinct from 'true'::jsonb then
     raise exception 'trainer must explicitly attribute transcribed effort to the client; own assessment is separate' using errcode='22023'; end if;
   end loop;
  end if;
 end loop;
end $$;

create function private.training_append_checkpoint(p_execution_id uuid,p_expected_revision integer,p_submission_id uuid,p_payload jsonb,p_reason text,p_correction boolean) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public,private,auth as $$
declare e public.guidance_training_executions%rowtype; existing public.guidance_training_checkpoints%rowtype;
 previous public.guidance_training_checkpoints%rowtype; saved public.guidance_training_checkpoints%rowtype; actor text; latest integer;
begin
 select * into e from public.guidance_training_executions where id=p_execution_id;
 if not found then raise exception 'execution unavailable' using errcode='P0002'; end if;
 actor:=private.training_require_actor(e.client_id);
 perform 1 from public.clients where id=e.client_id for share;
 actor:=private.training_require_actor(e.client_id);
 if e.source_actor_id<>private.current_profile_id() then raise exception 'only the original source author can append execution or correction' using errcode='42501'; end if;
 -- Lock serializes concurrent checkpoints and idempotent retry; it never updates source.
 select * into e from public.guidance_training_executions where id=p_execution_id for update;
 select * into existing from public.guidance_training_checkpoints where id=p_submission_id;
 if found then
  if existing.execution_id<>e.id or existing.source_actor_id<>private.current_profile_id() or existing.payload is distinct from p_payload
   or existing.expected_revision is distinct from p_expected_revision or existing.reason is distinct from nullif(btrim(p_reason),'')
   or (existing.kind='correction') is distinct from p_correction then
   raise exception 'submission identity already represents a different source statement' using errcode='22023'; end if;
  return to_jsonb(existing)||jsonb_build_object('alreadySaved',true);
 end if;
 select * into previous from public.guidance_training_checkpoints where execution_id=e.id order by revision desc limit 1;
 latest:=coalesce(previous.revision,0);
 if p_expected_revision is distinct from latest then raise exception 'execution revision changed; reload history' using errcode='40001'; end if;
 if p_submission_id is null or latest>=500 then raise exception 'submission identity required or history limit reached' using errcode='22023'; end if;
 if p_correction and (latest=0 or length(btrim(coalesce(p_reason,''))) not between 1 and 500) then
  raise exception 'correction needs an exact predecessor and an attributed reason' using errcode='22023'; end if;
 if not p_correction then
  if coalesce((private.guidance_start_state(e.client_id)->>'allowed')::boolean,false) is not true then
   raise exception 'current qualification lost; only historical correction allowed' using errcode='23514'; end if;
  if exists(select 1 from public.home_plans hp where hp.id=e.home_plan_id and (hp.withdrawn_at is not null or hp.deleted_at is not null or (hp.status='active' and not private.guidance_plan_currently_qualified(hp)))) then
   raise exception 'program qualification lost or withdrawn; only historical correction allowed' using errcode='23514'; end if;
  if exists(select 1 from public.home_plans active_hp where active_hp.client_id=e.client_id and active_hp.status='active' and active_hp.deleted_at is null and not private.guidance_plan_currently_qualified(active_hp)) then
   raise exception 'active program awaits trainer confirmation under current START; only historical correction allowed' using errcode='23514'; end if;
  if previous.status in ('completed','stopped') then
   raise exception 'closed execution requires append correction' using errcode='23514'; end if;
 end if;
 perform private.training_validate_payload(p_payload,e);
 insert into public.guidance_training_checkpoints(id,execution_id,client_id,revision,expected_revision,predecessor_id,kind,status,payload,reason,source_actor_id,source_actor_type,effort_source)
 values(p_submission_id,e.id,e.client_id,latest+1,latest,previous.id,case when p_correction then 'correction' else 'checkpoint' end,
  p_payload->>'status',p_payload,nullif(btrim(p_reason),''),private.current_profile_id(),actor,
  case when exists(select 1 from jsonb_array_elements(p_payload->'items') i cross join lateral jsonb_array_elements(coalesce(i->'sets','[]'::jsonb)) s where s ? 'rpe' or s ? 'rir') then 'client_reported' else null end) returning * into saved;
 return to_jsonb(saved)||jsonb_build_object('alreadySaved',false);
end $$;

create function public.save_guidance_training_checkpoint(p_execution_id uuid,p_expected_revision integer,p_submission_id uuid,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
begin return private.training_append_checkpoint(p_execution_id,p_expected_revision,p_submission_id,p_payload,null,false); end $$;
create function public.correct_guidance_training_execution(p_execution_id uuid,p_expected_revision integer,p_submission_id uuid,p_reason text,p_payload jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
begin return private.training_append_checkpoint(p_execution_id,p_expected_revision,p_submission_id,p_payload,p_reason,true); end $$;

create function public.guidance_training_history(
 p_client_id uuid default null,
 p_limit integer default 50,
 p_before_started_at timestamptz default null,
 p_before_id uuid default null
) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private,auth as $$
declare client uuid; trainer boolean; result jsonb; v_limit integer;
begin
 v_limit:=greatest(1,least(coalesce(p_limit,50),50));
 trainer:=private.is_trainer();
 if trainer then
  client:=p_client_id; perform private.require_trainer_aal2_for_guidance(client);
 else
  if auth.uid() is null or not private.is_client() then raise exception 'client authentication required' using errcode='42501'; end if;
  select cu.client_id into client from public.client_users cu join public.clients c on c.id=cu.client_id
   where cu.user_id=private.current_profile_id() and cu.status='active' and c.status='active' and c.deleted_at is null;
  if client is null or not private.client_can_access_client(client) or (p_client_id is not null and p_client_id<>client) then
   raise exception 'client access denied' using errcode='42501'; end if;
 end if;
 select coalesce(jsonb_agg(private.training_execution_result(e.id,trainer) order by e.started_at desc,e.id desc),'[]'::jsonb) into result
 from (select * from public.guidance_training_executions where client_id=client
  and (trainer or (source_actor_type='client' and source_actor_id=private.current_profile_id()))
  and (p_before_started_at is null or (started_at,id)<(p_before_started_at,coalesce(p_before_id,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
  order by started_at desc,id desc limit v_limit) e;
 return result;
end $$;

create function private.training_require_trainer_aal2() returns uuid
language plpgsql stable security invoker set search_path=pg_catalog,public,private,auth as $$
declare pid uuid;
begin
 if auth.uid() is null or not private.is_trainer() or not private.trainer_mfa_satisfied() then
  raise exception 'trainer AAL2 authentication required' using errcode='42501';
 end if;
 pid:=private.current_profile_id();
 if pid is null or not exists(select 1 from public.profiles p where p.id=pid and p.role='trainer') then
  raise exception 'trainer profile required' using errcode='42501';
 end if;
 return pid;
end $$;

create function private.training_text_array(p_value jsonb) returns text[]
language sql immutable security invoker set search_path=pg_catalog as $$
 select case when jsonb_typeof(p_value)='array'
  then coalesce((select array_agg(x) from jsonb_array_elements_text(p_value) x),'{}'::text[])
  else '{}'::text[] end;
$$;

create function private.training_exercise_row(e public.exercises) returns jsonb
language sql stable security invoker set search_path=pg_catalog,public as $$
 select jsonb_build_object(
  'id',e.id,
  'catalogId',e.catalog_id,
  'name',e.name,
  'nameEn',e.name_en,
  'clientName',e.client_name,
  'aliases',to_jsonb(e.aliases),
  'category',e.category,
  'movementPatterns',to_jsonb(e.movement_patterns),
  'workAreas',to_jsonb(e.work_areas),
  'equipment',to_jsonb(e.equipment_list),
  'settings',to_jsonb(e.settings),
  'settingRequirements',to_jsonb(e.setting_requirements),
  'dosageUnits',to_jsonb(e.dosage_units),
  'loadUnits',to_jsonb(e.load_units),
  'instruction',e.client_instruction,
  'cues',to_jsonb(e.cues),
  'familyId',e.family_id,
  'variantRelations',e.variant_relations,
  'origin',e.origin,
  'gapReason',e.gap_reason,
  'provenance',e.provenance,
  'instructionUrls',to_jsonb(e.instruction_urls),
  'contentRevision',e.content_revision,
  'contentSha256',e.content_sha256,
  'reviewQueueRank',e.review_queue_rank,
  'qualityStatus',e.quality_status,
  'textReviewStatus',e.text_review_status,
  'textReviewedHash',e.text_reviewed_hash,
  'textReviewedAt',e.text_reviewed_at,
  'videoReviewStatus',e.video_review_status,
  'approvedVideoUrl',e.approved_video_url,
  'videoReviewedAt',e.video_reviewed_at,
  'rightsStatus',e.rights_status,
  'rightsUsageScope',e.rights_usage_scope,
  'rightsNote',e.rights_note,
  'rightsConfirmedAt',e.rights_confirmed_at,
  'source',e.source,
  'updatedAt',e.updated_at
 );
$$;

create function public.import_exercise_library_draft(p_records jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare rec jsonb; cid text; existing public.exercises%rowtype; target_id uuid;
 v_rev integer; v_sha text; v_name_pl text; v_name_en text; v_aliases text[]; v_patterns text[];
 v_areas text[]; v_equip text[]; v_settings_arr text[]; v_reqs text[]; v_d_units text[]; v_l_units text[];
 v_cues_arr text[]; v_urls text[]; v_inserted integer:=0; v_updated integer:=0; v_unchanged integer:=0;
 v_reset integer:=0; v_queue_rank integer; v_text_changed boolean;
begin
 perform private.training_require_trainer_aal2();
 if jsonb_typeof(p_records) is distinct from 'array' or jsonb_array_length(p_records) not between 1 and 300 then
  raise exception 'bounded draft catalog array required' using errcode='22023'; end if;
 if (select count(distinct x->>'id') from jsonb_array_elements(p_records) x)<>jsonb_array_length(p_records) then
  raise exception 'unique catalog exercise ids required' using errcode='22023'; end if;
 for rec in select * from jsonb_array_elements(p_records) loop
  if jsonb_typeof(rec) is distinct from 'object' then raise exception 'catalog object required' using errcode='22023'; end if;
  cid:=btrim(coalesce(rec->>'id',''));
  v_sha:=btrim(coalesce(rec->>'content_sha256',''));
  v_name_pl:=btrim(coalesce(rec->'names'->>'pl',''));
  v_name_en:=nullif(btrim(coalesce(rec->'names'->>'en','')),'');
  if cid !~ '^sl-ex-[a-z0-9-]+$' or length(v_sha)<>64 or length(v_name_pl) not between 1 and 200
   or length(btrim(coalesce(rec->>'instruction',''))) not between 1 and 4000
   or coalesce((rec->>'content_revision')::integer,0)<1 then
   raise exception 'valid catalog id, revision, hash, names and instruction required' using errcode='22023'; end if;
  if coalesce(rec->'status'->>'publication','')<>'unpublished'
   or coalesce(rec->'status'->>'text_review','')<>'draft_needs_trainer_review'
   or coalesce(rec->'status'->>'video_review','') not in ('not_reviewed','no_source_video','not_applicable')
   or coalesce(rec->'status'->>'rights','') not in ('unconfirmed','not_needed') then
   raise exception 'draft catalog import cannot bring reviewed or published statuses' using errcode='23514'; end if;
  v_rev:=(rec->>'content_revision')::integer;
  v_aliases:=private.training_text_array(rec->'aliases');
  v_patterns:=private.training_text_array(rec->'movement_patterns');
  v_areas:=private.training_text_array(rec->'work_areas');
  v_equip:=private.training_text_array(rec->'equipment');
  v_settings_arr:=private.training_text_array(rec->'settings');
  v_reqs:=private.training_text_array(rec->'setting_requirements');
  v_d_units:=private.training_text_array(rec->'dosage_units');
  v_l_units:=private.training_text_array(rec->'load_units');
  v_cues_arr:=private.training_text_array(rec->'cues');
  v_urls:=private.training_text_array(rec->'instruction_urls');
  v_queue_rank:=case when rec ? 'review_queue_rank' and rec->'review_queue_rank'<>'null'::jsonb then (rec->>'review_queue_rank')::integer else null end;
  target_id:=private.training_catalog_uuid(cid);
  select * into existing from public.exercises where catalog_id=cid and deleted_at is null for update;
  if not found then
   insert into public.exercises(
    id,owner_trainer_id,catalog_id,name,name_en,client_name,aliases,category,region,pattern,equipment,
    movement_patterns,work_areas,equipment_list,settings,setting_requirements,dosage_units,load_units,
    client_instruction,cues,family_id,variant_relations,origin,gap_reason,authorship,provenance,instruction_urls,
    tags,source,source_order,content_revision,content_sha256,imported_catalog_sha256,review_queue_rank,
    quality_status,text_review_status,video_review_status,rights_status
   ) values(
    target_id,null,cid,v_name_pl,v_name_en,v_name_pl,v_aliases,nullif(btrim(coalesce(rec->>'category','')),''),
    nullif(array_to_string(v_areas,', '),''),nullif(array_to_string(v_patterns,', '),''),nullif(array_to_string(v_equip,', '),''),
    v_patterns,v_areas,v_equip,v_settings_arr,v_reqs,v_d_units,v_l_units,btrim(rec->>'instruction'),v_cues_arr,
    nullif(btrim(coalesce(rec->>'family_id','')),''),coalesce(rec->'variant_relations','[]'::jsonb),
    nullif(btrim(coalesce(rec->>'origin','')),''),nullif(btrim(coalesce(rec->>'gap_reason','')),''),
    coalesce(rec->'authorship','{}'::jsonb),coalesce(rec->'provenance','[]'::jsonb),v_urls,
    v_aliases,'studio_las_catalog_v3',v_queue_rank,v_rev,v_sha,v_sha,v_queue_rank,
    'draft','draft_needs_trainer_review',
    case when coalesce(array_length(v_urls,1),0)=0 then coalesce(nullif(rec->'status'->>'video_review',''),'no_source_video') else 'not_reviewed' end,
    case when coalesce(array_length(v_urls,1),0)=0 then coalesce(nullif(rec->'status'->>'rights',''),'unconfirmed') else 'unconfirmed' end
   );
   v_inserted:=v_inserted+1;
  else
   v_text_changed:=existing.imported_catalog_sha256 is distinct from v_sha;
   if not v_text_changed and existing.review_queue_rank is not distinct from v_queue_rank
    and existing.variant_relations is not distinct from coalesce(rec->'variant_relations','[]'::jsonb)
    and existing.instruction_urls is not distinct from v_urls
    and existing.load_units is not distinct from v_l_units then
    v_unchanged:=v_unchanged+1;
   else
    if v_text_changed and existing.text_review_status='reviewed' then v_reset:=v_reset+1; end if;
    update public.exercises set
     name=case when v_text_changed then v_name_pl else existing.name end,
     client_name=case when v_text_changed then v_name_pl else existing.client_name end,
     name_en=v_name_en,
     aliases=v_aliases,
     category=nullif(btrim(coalesce(rec->>'category','')),''),
     region=nullif(array_to_string(v_areas,', '),''),
     pattern=nullif(array_to_string(v_patterns,', '),''),
     equipment=nullif(array_to_string(v_equip,', '),''),
     movement_patterns=v_patterns,
     work_areas=v_areas,
     equipment_list=v_equip,
     settings=v_settings_arr,
     setting_requirements=v_reqs,
     dosage_units=v_d_units,
     load_units=v_l_units,
     client_instruction=case when v_text_changed then btrim(rec->>'instruction') else existing.client_instruction end,
     cues=case when v_text_changed then v_cues_arr else existing.cues end,
     family_id=nullif(btrim(coalesce(rec->>'family_id','')),''),
     variant_relations=coalesce(rec->'variant_relations','[]'::jsonb),
     origin=nullif(btrim(coalesce(rec->>'origin','')),''),
     gap_reason=nullif(btrim(coalesce(rec->>'gap_reason','')),''),
     authorship=coalesce(rec->'authorship','{}'::jsonb),
     provenance=coalesce(rec->'provenance','[]'::jsonb),
     instruction_urls=v_urls,
     tags=v_aliases,
     source_order=v_queue_rank,
     review_queue_rank=v_queue_rank,
     content_revision=case when v_text_changed then greatest(existing.content_revision+1,v_rev) else existing.content_revision end,
     content_sha256=case when v_text_changed then v_sha else existing.content_sha256 end,
     imported_catalog_sha256=v_sha,
     quality_status=case when v_text_changed then 'draft' else existing.quality_status end,
     text_review_status=case when v_text_changed then 'draft_needs_trainer_review' else existing.text_review_status end,
     text_reviewed_hash=case when v_text_changed then null else existing.text_reviewed_hash end,
     text_reviewed_at=case when v_text_changed then null else existing.text_reviewed_at end,
     text_reviewed_by=case when v_text_changed then null else existing.text_reviewed_by end,
     video_review_status=case when v_text_changed or (existing.approved_video_url is not null and existing.rights_usage_scope='external_link_only' and not(existing.approved_video_url=any(v_urls))) then case when coalesce(array_length(v_urls,1),0)=0 then 'no_source_video' else 'not_reviewed' end else existing.video_review_status end,
     approved_video_url=case when v_text_changed or (existing.approved_video_url is not null and existing.rights_usage_scope='external_link_only' and not(existing.approved_video_url=any(v_urls))) then null else existing.approved_video_url end,
     video_url=case when v_text_changed or (existing.approved_video_url is not null and existing.rights_usage_scope='external_link_only' and not(existing.approved_video_url=any(v_urls))) then null else existing.video_url end,
     video_reviewed_at=case when v_text_changed or (existing.approved_video_url is not null and existing.rights_usage_scope='external_link_only' and not(existing.approved_video_url=any(v_urls))) then null else existing.video_reviewed_at end,
     video_reviewed_by=case when v_text_changed or (existing.approved_video_url is not null and existing.rights_usage_scope='external_link_only' and not(existing.approved_video_url=any(v_urls))) then null else existing.video_reviewed_by end,
     video_reviewed_for_hash=case when v_text_changed or (existing.approved_video_url is not null and existing.rights_usage_scope='external_link_only' and not(existing.approved_video_url=any(v_urls))) then null else existing.video_reviewed_for_hash end,
     video_reviewed_for_revision=case when v_text_changed or (existing.approved_video_url is not null and existing.rights_usage_scope='external_link_only' and not(existing.approved_video_url=any(v_urls))) then null else existing.video_reviewed_for_revision end,
     updated_at=now()
    where id=existing.id;
    v_updated:=v_updated+1;
   end if;
  end if;
 end loop;
 return jsonb_build_object('inserted',v_inserted,'updated',v_updated,'unchanged',v_unchanged,'resetReviews',v_reset,'total',jsonb_array_length(p_records));
end $$;

create function public.qualify_exercise_text(
 p_exercise_id uuid,
 p_expected_hash text,
 p_decision text,
 p_name text default null,
 p_client_instruction text default null,
 p_cues jsonb default null
) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare trainer_id uuid; e public.exercises%rowtype; updated public.exercises%rowtype;
 next_name text; next_instr text; next_cues text[]; next_hash text; next_rev integer; edited boolean:=false;
 invalidate_video boolean:=false;
begin
 trainer_id:=private.training_require_trainer_aal2();
 if p_decision not in ('reviewed','draft_needs_trainer_review','rejected') then
  raise exception 'explicit text qualification decision required' using errcode='22023'; end if;
 select * into e from public.exercises where id=p_exercise_id and deleted_at is null
  and (owner_trainer_id is null or owner_trainer_id=trainer_id) for update;
 if not found then raise exception 'exercise unavailable' using errcode='P0002'; end if;
 if e.content_sha256 is not null and p_expected_hash is distinct from e.content_sha256 then
  raise exception 'exercise content hash changed; reload before approving' using errcode='40001'; end if;
 next_name:=coalesce(nullif(btrim(coalesce(p_name,'')),''),e.name);
 next_instr:=coalesce(nullif(btrim(coalesce(p_client_instruction,'')),''),e.client_instruction);
 next_cues:=case when p_cues is not null then private.training_text_array(p_cues) else e.cues end;
 if length(next_name) not between 1 and 200 or length(coalesce(next_instr,'')) not between 1 and 4000 then
  raise exception 'valid exercise name and client instruction required' using errcode='22023'; end if;
 edited:=next_name is distinct from e.name or next_instr is distinct from e.client_instruction or next_cues is distinct from e.cues;
 next_rev:=case when edited then e.content_revision+1 else e.content_revision end;
 next_hash:=case when edited or e.content_sha256 is null then private.training_catalog_content_hash(next_name,next_instr,next_cues) else e.content_sha256 end;
 invalidate_video:=edited and e.video_review_status='reviewed';
 update public.exercises set
  name=next_name,
  client_name=next_name,
  client_instruction=next_instr,
  cues=next_cues,
  content_revision=next_rev,
  content_sha256=next_hash,
  text_review_status=p_decision,
  text_reviewed_hash=case when p_decision='reviewed' then next_hash else null end,
  text_reviewed_at=case when p_decision='reviewed' then now() else null end,
  text_reviewed_by=case when p_decision='reviewed' then trainer_id else null end,
  quality_status=case when p_decision='reviewed' then 'reviewed' when p_decision='rejected' then 'needs_review' else 'draft' end,
  video_review_status=case when invalidate_video then case when coalesce(array_length(e.instruction_urls,1),0)=0 then 'no_source_video' else 'not_reviewed' end else e.video_review_status end,
  approved_video_url=case when invalidate_video then null else e.approved_video_url end,
  video_url=case when invalidate_video then null else e.video_url end,
  video_reviewed_at=case when invalidate_video then null else e.video_reviewed_at end,
  video_reviewed_by=case when invalidate_video then null else e.video_reviewed_by end,
  video_reviewed_for_hash=case when invalidate_video then null else e.video_reviewed_for_hash end,
  video_reviewed_for_revision=case when invalidate_video then null else e.video_reviewed_for_revision end,
  updated_at=now()
 where id=e.id returning * into updated;
 return private.training_exercise_row(updated);
end $$;

create function public.qualify_exercise_media(
 p_exercise_id uuid,
 p_expected_revision integer,
 p_video_decision text,
 p_video_url text default null,
 p_rights_status text default 'unconfirmed',
 p_rights_scope text default null,
 p_rights_note text default null
) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare trainer_id uuid; e public.exercises%rowtype; updated public.exercises%rowtype; clean_url text; clean_note text; bound_hash text;
begin
 trainer_id:=private.training_require_trainer_aal2();
 if p_video_decision not in ('not_reviewed','no_source_video','reviewed','rejected','not_applicable')
  or p_rights_status not in ('unconfirmed','confirmed','rejected','not_needed') then
  raise exception 'explicit video and rights status required' using errcode='22023'; end if;
 if p_rights_scope is not null and p_rights_scope not in ('external_link_only','owned_recording','public_licensed','none') then
  raise exception 'supported rights usage scope required' using errcode='22023'; end if;
 select * into e from public.exercises where id=p_exercise_id and deleted_at is null
  and (owner_trainer_id is null or owner_trainer_id=trainer_id) for update;
 if not found then raise exception 'exercise unavailable' using errcode='P0002'; end if;
 if p_expected_revision is distinct from e.content_revision then
  raise exception 'exercise revision changed; reload before approving media' using errcode='40001'; end if;
 clean_url:=nullif(btrim(coalesce(p_video_url,'')),'');
 clean_note:=nullif(btrim(coalesce(p_rights_note,'')),'');
 if length(coalesce(clean_note,''))>1000 then raise exception 'rights note too long' using errcode='22023'; end if;
 if p_video_decision='reviewed' then
  if p_rights_status is distinct from 'confirmed' or p_rights_scope not in ('external_link_only','owned_recording','public_licensed') then
   raise exception 'approving instructional media requires confirmed usage rights and scope' using errcode='23514'; end if;
  if clean_url is null or length(clean_url) not between 10 and 500 or clean_url !~ '^https://' then
   raise exception 'valid https instructional video url required' using errcode='22023'; end if;
  bound_hash:=coalesce(e.content_sha256,private.training_catalog_content_hash(e.name,e.client_instruction,e.cues));
 else
  clean_url:=null;
  bound_hash:=null;
 end if;
 update public.exercises set
  video_review_status=p_video_decision,
  approved_video_url=clean_url,
  video_url=clean_url,
  video_reviewed_at=case when p_video_decision='reviewed' then now() else null end,
  video_reviewed_by=case when p_video_decision='reviewed' then trainer_id else null end,
  video_reviewed_for_hash=bound_hash,
  video_reviewed_for_revision=case when p_video_decision='reviewed' then e.content_revision else null end,
  rights_status=p_rights_status,
  rights_usage_scope=p_rights_scope,
  rights_note=clean_note,
  rights_confirmed_at=case when p_rights_status='confirmed' then now() else null end,
  rights_confirmed_by=case when p_rights_status='confirmed' then trainer_id else null end,
  updated_at=now()
 where id=e.id returning * into updated;
 return private.training_exercise_row(updated);
end $$;

create function public.exercise_library_catalog(
 p_search text default null,
 p_only_queue boolean default false,
 p_limit integer default 60,
 p_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private,auth as $$
declare trainer_id uuid; q text; v_limit integer; v_offset integer;
begin
 trainer_id:=private.training_require_trainer_aal2();
 q:=nullif(lower(btrim(coalesce(p_search,''))),'');
 v_limit:=greatest(1,least(coalesce(p_limit,60),250));
 v_offset:=greatest(0,coalesce(p_offset,0));
 return jsonb_build_object(
  'items',coalesce((
   select jsonb_agg(private.training_exercise_row(x) order by x.review_queue_rank nulls last,x.name,x.id)
   from (
    select * from public.exercises e
    where e.deleted_at is null and (e.owner_trainer_id is null or e.owner_trainer_id=trainer_id)
     and (not coalesce(p_only_queue,false) or e.review_queue_rank is not null)
     and (q is null or lower(e.name) like '%'||q||'%' or lower(coalesce(e.name_en,'')) like '%'||q||'%'
      or lower(coalesce(e.catalog_id,'')) like '%'||q||'%'
      or lower(coalesce(e.pattern,'')) like '%'||q||'%'
      or lower(coalesce(e.equipment,'')) like '%'||q||'%'
      or exists(select 1 from unnest(e.aliases) a where lower(a) like '%'||q||'%'))
    order by e.review_queue_rank nulls last,e.name,e.id
    limit v_limit offset v_offset
   ) x
  ),'[]'::jsonb),
  'total',(select count(*) from public.exercises e where e.deleted_at is null and (e.owner_trainer_id is null or e.owner_trainer_id=trainer_id)),
  'queueTotal',(select count(*) from public.exercises e where e.deleted_at is null and (e.owner_trainer_id is null or e.owner_trainer_id=trainer_id) and e.review_queue_rank is not null),
  'reviewedTextTotal',(select count(*) from public.exercises e where e.deleted_at is null and (e.owner_trainer_id is null or e.owner_trainer_id=trainer_id) and e.text_review_status='reviewed' and e.quality_status='reviewed'),
  'reviewedMediaTotal',(select count(*) from public.exercises e where e.deleted_at is null and (e.owner_trainer_id is null or e.owner_trainer_id=trainer_id) and e.video_review_status='reviewed' and e.rights_status='confirmed')
 );
end $$;

create function public.record_guidance_training_decision(p_client_id uuid,p_execution_id uuid,p_checkpoint_revision integer,p_interpretation text,p_decision text,p_submission_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog,public,private,auth as $$
declare checkpoint public.guidance_training_checkpoints%rowtype; d public.guidance_training_decisions%rowtype;
begin
 perform private.require_trainer_aal2_for_guidance(p_client_id);
 perform 1 from public.clients where id=p_client_id for share;
 perform private.require_trainer_aal2_for_guidance(p_client_id);
 select * into checkpoint from public.guidance_training_checkpoints where execution_id=p_execution_id and client_id=p_client_id and revision=p_checkpoint_revision;
 if not found then raise exception 'exact same-client execution evidence required' using errcode='22023'; end if;
 if p_submission_id is null or length(btrim(coalesce(p_interpretation,''))) not between 1 and 4000 or length(btrim(coalesce(p_decision,''))) not between 1 and 1000 then
  raise exception 'explicit trainer interpretation and decision required' using errcode='22023'; end if;
 insert into public.guidance_training_decisions(id,client_id,execution_id,checkpoint_revision,checkpoint_id,interpretation,decision,created_by)
 values(p_submission_id,p_client_id,p_execution_id,p_checkpoint_revision,checkpoint.id,btrim(p_interpretation),btrim(p_decision),private.current_profile_id())
 on conflict(id) do nothing returning * into d;
 if not found then
  select * into d from public.guidance_training_decisions where id=p_submission_id;
  if d.client_id is distinct from p_client_id or d.execution_id is distinct from p_execution_id or d.checkpoint_id is distinct from checkpoint.id
   or d.created_by is distinct from private.current_profile_id() or d.interpretation is distinct from btrim(p_interpretation) or d.decision is distinct from btrim(p_decision) then
   raise exception 'decision submission identity conflict' using errcode='22023'; end if;
 end if;
 return to_jsonb(d);
end $$;

-- Reuse the existing content-free audit contract; never put payload values in logs.
create trigger audit_sensitive_row_change after insert on public.guidance_training_executions for each row execute function public.audit_sensitive_row_change();
create trigger audit_sensitive_row_change after insert on public.guidance_training_checkpoints for each row execute function public.audit_sensitive_row_change();
create trigger audit_sensitive_row_change after insert on public.guidance_training_decisions for each row execute function public.audit_sensitive_row_change();

do $$ declare f record; begin
 for f in select p.oid::regprocedure identity from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='private' and (p.proname like 'training_%' or p.proname in ('guidance_start_state','guidance_plan_currently_qualified','guard_guidance_plan','first_guidance_start_state','require_first_guidance_start','guard_first_guidance_start')) loop
  execute format('revoke all on function %s from public,anon,authenticated',f.identity);
 end loop;
 for f in select p.oid::regprocedure identity from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
  and p.proname in ('guidance_training_program','current_guidance_training','save_guidance_training_draft','start_guidance_training_execution',
   'save_guidance_training_checkpoint','correct_guidance_training_execution','guidance_training_history','record_guidance_training_decision',
   'import_exercise_library_draft','qualify_exercise_text','qualify_exercise_media','exercise_library_catalog','client_portal_snapshot',
   'approve_home_plan_guidance','publish_home_plan_guidance','confirm_home_plan_qualification') loop
  execute format('revoke all on function %s from public,anon',f.identity);
  execute format('grant execute on function %s to authenticated',f.identity);
 end loop;
end $$;
commit;
