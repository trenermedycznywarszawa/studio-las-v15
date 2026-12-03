-- T2 local candidate only. No history rewrite; no Auth changes.
begin;

create or replace function private.training_validate_set(p_set jsonb,p_planned boolean,p_fields jsonb default '{}') returns void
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
  elsif p_set->>'loadUnit'='bodyweight' then
   if (p_set ? 'bandLabel') or (not p_planned and not(p_fields ? 'load')) then
    raise exception 'bodyweight requires requested load, without a band label' using errcode='22023'; end if;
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

-- Small Polish alias normalization. No stemming engine or external dependency.
create function private.training_library_matches(p_query text,p_exercise public.exercises) returns boolean
language sql immutable security invoker set search_path=pg_catalog as $$
 select nullif(btrim(coalesce(p_query,'')),'') is null or not exists(
  select 1 from regexp_split_to_table(
   translate(lower(btrim(p_query)),'ąćęłńóśźż','acelnoszz'),E'\\s+') token
  where strpos(
   translate(lower(concat_ws(' ',p_exercise.name,p_exercise.name_en,p_exercise.client_name,p_exercise.catalog_id,p_exercise.pattern,p_exercise.equipment,array_to_string(p_exercise.aliases,' '))),'ąćęłńóśźż','acelnoszz'),
   case when token ~ '^gum(a|y|e|ie|ach|ami|om)?$' then 'gum' when token ~ '^krzesl[oaeyu]$' then 'krzesl' else token end
  )=0
 );
$$;
revoke all on function private.training_library_matches(text,public.exercises) from public,anon,authenticated;

-- Metadata projection of existing immutable sources, not another queue/table.
-- SECURITY INVOKER preserves the underlying same-client trainer/AAL2 RLS.
create view public.guidance_training_attention_sources
with (security_invoker=true,security_barrier=true) as
select e.id::text||'/'||coalesce(result->>'itemId',e.unit_id) as id,
 e.client_id,e.id as execution_id,e.home_plan_id,e.unit_id,
 result->>'itemId' as item_id,
 coalesce(instruction->>'name',unit->>'label','Jednostka treningowa') as action_name,
 coalesce(e.instruction_snapshot->'plan'->>'title','Program') as plan_title,
 e.release_version,c.id as checkpoint_id,c.revision,
 lpad(c.revision::text,10,'0')||'/'||c.id::text as source_revision,
 c.payload->>'occurredAt' as occurred_at,c.recorded_at,
 (c.payload->>'status') as execution_status,result->>'status' as item_status,
 case
  when (c.payload->>'status')='in_progress' and c.kind<>'correction' then null
  when result->>'status' is distinct from 'not_done' and
   ((c.payload->>'status')='stopped' or result->>'status'='stopped') then 'stopped'
  when result->>'status'='changed_or_partial' then 'changed'
  when c.kind='correction' and exists(
   select 1 from public.guidance_training_checkpoints prior
   where prior.execution_id=e.id and prior.revision<c.revision
    and ((prior.payload->>'status')<>'in_progress' or prior.kind='correction') and (
    (prior.payload->>'status'='stopped' and
     (result is null or exists(select 1 from jsonb_array_elements(prior.payload->'items') pi where pi->>'itemId'=result->>'itemId' and pi->>'status'<>'not_done')))
    or exists(select 1 from jsonb_array_elements(prior.payload->'items') pi
     where pi->>'itemId'=result->>'itemId' and pi->>'status' in ('stopped','changed_or_partial'))
   )
  ) then 'corrected'
  else null
 end as review_reason
from public.guidance_training_executions e
join lateral (select * from public.guidance_training_checkpoints cp where cp.execution_id=e.id order by cp.revision desc limit 1) c on true
left join lateral (
 select value as result from jsonb_array_elements(c.payload->'items')
 union all
 -- A correction may remove an item. Keep that exact prior review source visible
 -- under the new checkpoint, rather than silently dropping the trainer's context.
 select distinct on (pi->>'itemId') jsonb_build_object('itemId',pi->>'itemId')
 from public.guidance_training_checkpoints prior
 cross join lateral jsonb_array_elements(prior.payload->'items') pi
 where c.kind='correction' and prior.execution_id=e.id and prior.revision<c.revision
  and ((prior.payload->>'status')<>'in_progress' or prior.kind='correction')
  and ((prior.payload->>'status'='stopped' and pi->>'status'<>'not_done') or pi->>'status' in ('stopped','changed_or_partial'))
  and not exists(select 1 from jsonb_array_elements(c.payload->'items') current_item where current_item->>'itemId'=pi->>'itemId')
 union all
 -- One unit source for an explicit stop before any item was performed. Keep
 -- this identity through corrections, including an originally empty items list.
 select null::jsonb
 where ((c.payload->>'status')='stopped' and not exists(
   select 1 from jsonb_array_elements(c.payload->'items') current_item
   where current_item->>'status' is distinct from 'not_done'))
  or (c.kind='correction' and exists(
   select 1 from public.guidance_training_checkpoints unit_stop
   where unit_stop.execution_id=e.id and unit_stop.revision<c.revision
    and unit_stop.payload->>'status'='stopped' and not exists(
     select 1 from jsonb_array_elements(unit_stop.payload->'items') old_item
     where old_item->>'status' is distinct from 'not_done')))
) results on true
left join lateral (
 select i as instruction from jsonb_array_elements(e.instruction_snapshot->'items') i where i->>'id'=result->>'itemId' limit 1
) instructions on true
left join lateral (
 select u as unit from jsonb_array_elements(e.instruction_snapshot->'plan'->'training_units') u where u->>'id'=e.unit_id limit 1
) units on true
where e.source_actor_type='client' and private.is_trainer() and private.trainer_mfa_satisfied();
revoke all on public.guidance_training_attention_sources from public,anon,authenticated;
grant select on public.guidance_training_attention_sources to authenticated;
comment on view public.guidance_training_attention_sources is 'Trainer-only T1 source metadata; existing trainer_signal_reviews owns acknowledgement. No source notes, sets or private decisions.';

create or replace function public.exercise_library_catalog(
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
     and private.training_library_matches(q,e)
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
commit;
