-- TEST B: no inferred qualification, loss of historical data or paper bypass.
reset role;
create function pg_temp.freeze_assert(value boolean,label text) returns void language plpgsql as $$
 begin if value is distinct from true then raise exception 'FREEZE B: %',label; end if; end $$;
create function pg_temp.freeze_error(command text,expected text) returns void language plpgsql as $$
 declare actual text; begin begin execute command; exception when others then actual:=sqlstate; end;
 if actual is distinct from expected then raise exception 'FREEZE B: expected %, got %',expected,actual; end if; end $$;
select pg_temp.freeze_assert(not exists(select 1 from public.home_plans where client_id in (pg_temp.freeze_id('app-client'),pg_temp.freeze_id('paper-client'),pg_temp.freeze_id('hybrid-client')) and (qualified_pwd_session_id is not null or qualified_pwd_version_hash is not null or qualified_by is not null or qualified_at is not null)),'no fake qualification of legacy records');
select pg_temp.freeze_assert((select count(*)=27 from freeze_legacy_before),'12 plans, 12 items, 3 earlier executions');
select pg_temp.freeze_assert(not exists(
 select 1 from freeze_legacy_before b left join (
 select 'plan' kind,id,to_jsonb(p)-array['training_units','qualified_pwd_session_id','qualified_pwd_version_hash','qualification_invalidated_at','qualified_at','qualified_by'] as current from public.home_plans p
 union all select 'item',id,to_jsonb(i)-'training_spec' from public.home_plan_items i
 union all select 'event',id,to_jsonb(e) from public.guidance_events e) a using(kind,id)
 where a.current is distinct from b.original),'all legacy records byte-equivalent as jsonb after removing added fields');
do $$ declare channel text; p public.home_plans; successor public.home_plans; begin
 foreach channel in array array['app','paper','hybrid'] loop
  perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.freeze_id(channel||'-auth'),'role','authenticated','aal','aal1')::text,true);
  execute 'set local role authenticated';
  perform pg_temp.freeze_assert(public.client_portal_snapshot()->'homePlan'='null'::jsonb and public.client_portal_snapshot()->>'guidanceRequiresTrainerConfirmation'='true','legacy '||channel||' waits for trainer');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.freeze_id('owner-auth'),'role','authenticated','aal','aal1')::text,true);
  perform pg_temp.freeze_error(format('select public.confirm_home_plan_qualification(%L,2)',pg_temp.freeze_id(channel||'-active')),'42501');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.freeze_id('owner-auth'),'role','authenticated','aal','aal2')::text,true);
  perform pg_temp.freeze_error(format('select public.confirm_home_plan_qualification(%L,1)',pg_temp.freeze_id(channel||'-archived')),'23514');
  p:=public.confirm_home_plan_qualification(pg_temp.freeze_id(channel||'-active'),2);
  perform pg_temp.freeze_assert(p.qualified_pwd_session_id is not null and p.qualified_pwd_version_hash is not null and p.release_version=2,'explicit trainer binding preserves release');
  if channel<>'app' then perform pg_temp.freeze_assert(p.delivery_status='paper_retirement_unresolved','confirmation does not invent paper retirement'); end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.freeze_id(channel||'-auth'),'role','authenticated','aal','aal1')::text,true);
  perform pg_temp.freeze_assert(public.client_portal_snapshot()->'homePlan'->>'id'=pg_temp.freeze_id(channel||'-active')::text,'legacy exact program restored after conscious approval');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.freeze_id('owner-auth'),'role','authenticated','aal','aal2')::text,true);
  perform pg_temp.freeze_error(format('select public.publish_home_plan_guidance(%L)',pg_temp.freeze_id(channel||'-approved')),'23514');
  successor:=public.clone_home_plan_guidance(pg_temp.freeze_id(channel||'-approved'));
  perform pg_temp.freeze_assert(successor.approved_at is null and successor.qualified_pwd_session_id is null,'approved legacy draft requires new conscious approval');
  perform public.approve_home_plan_guidance(successor.id,successor.content_revision);
  if channel<>'app' then
   perform pg_temp.freeze_error(format('select public.publish_home_plan_guidance(%L)',successor.id),'23514');
   perform public.confirm_home_plan_paper_retirement(pg_temp.freeze_id(channel||'-active'));
  end if;
  perform public.publish_home_plan_guidance(successor.id);
  perform public.approve_home_plan_guidance(pg_temp.freeze_id(channel||'-draft'),(select content_revision from public.home_plans where id=pg_temp.freeze_id(channel||'-draft')));
  execute 'reset role';
 end loop;
end $$;
select pg_temp.freeze_assert((select count(*)=3 from public.guidance_events where id in (pg_temp.freeze_id('app-history'),pg_temp.freeze_id('paper-history'),pg_temp.freeze_id('hybrid-history'))),'earlier executions preserved after replacements');
select 'TRAINING_FREEZE_TEST_B_PASS';
reset role;
