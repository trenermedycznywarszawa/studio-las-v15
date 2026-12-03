-- Fictional candidate acceptance only. Must run inside a local rollback boundary.
begin;
create function pg_temp.training_assert(value boolean,label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'TRAINING ASSERTION: %',label; end if; end $$;
create function pg_temp.training_error(command text,expected text) returns void language plpgsql as $$
declare actual text;
begin begin execute command; exception when others then actual:=sqlstate; end;
 if actual is distinct from expected then raise exception 'Expected %, got % for %',expected,coalesce(actual,'success'),command; end if;
end $$;
create function pg_temp.training_item(identity text,unit text,level integer) returns jsonb language sql as $$
 select jsonb_build_object('id',identity,'unitId',unit,'exerciseId','f3000000-0000-4000-8000-000000000001',
 'name','Fictional assigned instruction','dosage','Trainer-selected fictional dose','clientCue','Individual fictional goal and cue',
 'stopCriteria','Agreed fictional boundary','frequency','Agreed situation','sortOrder',level,
 'trainingSpec',jsonb_build_object('unitId',unit,'recordingLevel',level,
 'requestedFields',case when level=0 then '{}'::jsonb when level=1 then '{"status":"Next trainer decision","note":"Next conversation"}'::jsonb
  else '{"kind":"Warmup versus working dose","repetitions":"Dose review","load":"Dose review","rpe":"Client declaration","durationSeconds":"Selected time task","distanceM":"Selected movement goal","restSeconds":"Context","note":"Next conversation"}'::jsonb end,
 'plannedSets','[{"kind":"warmup","repetitionsMin":5,"repetitionsMax":8,"load":0,"loadUnit":"kg"},{"kind":"working","repetitionsMin":8,"repetitionsMax":12,"load":10,"loadUnit":"kg"}]'::jsonb,
 'group','{"label":"A1","order":1}'::jsonb,
 'variants','{"short":{"label":"Short","instruction":"Trainer-approved fictional short instruction","stopCriteria":"Agreed short boundary","plannedSets":[{"kind":"working","repetitionsMin":4}]},"substitute":{"label":"Substitute","instruction":"Trainer-approved fictional replacement","stopCriteria":"Agreed replacement boundary","exerciseId":"f3000000-0000-4000-8000-000000000002","plannedSets":[{"kind":"working","repetitionsMin":4}]}}'::jsonb));
$$;
create function pg_temp.training_units() returns jsonb language sql as $$ select '[
 {"id":"practice","label":"After a daily anchor","form":"practice","when":"After fictional morning coffee","setting":"home","executionContext":"independent"},
 {"id":"studio","label":"Studio — any chosen name","form":"full","when":"Agreed studio day","setting":"studio","executionContext":"coached"},
 {"id":"home-a","label":"Home A","form":"micro","when":"Agreed day A","setting":"home","executionContext":"independent"},
 {"id":"home-b","label":"Home B","form":"full","when":"Agreed day B","setting":"home","executionContext":"independent"}]'::jsonb $$;
create function pg_temp.training_items() returns jsonb language sql as $$ select jsonb_build_array(
 pg_temp.training_item('e3000000-0000-4000-8000-000000000001','practice',0),
 pg_temp.training_item('e3000000-0000-4000-8000-000000000002','studio',2),
 pg_temp.training_item('e3000000-0000-4000-8000-000000000003','home-a',1),
 pg_temp.training_item('e3000000-0000-4000-8000-000000000004','home-b',2)) $$;
create function pg_temp.training_payload(state text default 'in_progress') returns jsonb language sql as $$
 select jsonb_build_object('status',state,'occurredAt',clock_timestamp(),'items','[
 {"itemId":"e3000000-0000-4000-8000-000000000002","variant":"substitute","status":"changed_or_partial","sets":[
 {"kind":"warmup","repetitions":10,"load":0,"loadUnit":"kg","confirmed":true},
 {"kind":"working","repetitions":8,"load":8,"loadUnit":"kg","rpe":6,"confirmed":true}],"note":"Fictional source response"}]'::jsonb);
$$;
insert into auth.users(id,email) values
 ('a3000000-0000-4000-8000-000000000001','training-owner@example.invalid'),
 ('a3000000-0000-4000-8000-000000000002','training-client@example.invalid'),
 ('a3000000-0000-4000-8000-000000000003','training-other-owner@example.invalid'),
 ('a3000000-0000-4000-8000-000000000004','training-other-client@example.invalid');
insert into public.profiles(id,auth_user_id,role) values
 ('b3000000-0000-4000-8000-000000000001','a3000000-0000-4000-8000-000000000001','trainer'),
 ('b3000000-0000-4000-8000-000000000002','a3000000-0000-4000-8000-000000000002','client'),
 ('b3000000-0000-4000-8000-000000000003','a3000000-0000-4000-8000-000000000003','trainer'),
 ('b3000000-0000-4000-8000-000000000004','a3000000-0000-4000-8000-000000000004','client');
insert into public.clients(id,owner_trainer_id,name) values
 ('c3000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','Fictional training A'),
 ('c3000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000003','Fictional training B');
insert into public.client_users(client_id,user_id,status) values
 ('c3000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000002','active'),
 ('c3000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000004','active');
insert into public.exercises(id,owner_trainer_id,name,client_instruction,quality_status) values
 ('f3000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','Fictional reviewed exercise','Internally authored fictional base instruction','reviewed'),
 ('f3000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000001','Fictional reviewed substitute','Internally authored fictional substitute instruction','reviewed'),
 ('f3000000-0000-4000-8000-000000000003','b3000000-0000-4000-8000-000000000001','Fictional unreviewed draft','Unapproved fictional text','draft');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select public.save_pwd_workflow('c3000000-0000-4000-8000-000000000001',current_date,'Fictional goal','Fictional meaning','Fictional boundaries','Trainer meaning','continue_guidance','Guidance','[]'::jsonb);
insert into public.home_plans(id,client_id,title,focus,guidance_channel,status) values
 ('d3000000-0000-4000-8000-000000000001','c3000000-0000-4000-8000-000000000001','Fictional one Guidance program','Fictional client-safe focus','app','draft');
do $$ declare result jsonb; revision integer; changed jsonb; prior_revision integer; path text[]; begin
 result:=public.save_guidance_training_draft('d3000000-0000-4000-8000-000000000001',1,pg_temp.training_units(),pg_temp.training_items());
 revision:=(result->'plan'->>'content_revision')::integer;
 perform pg_temp.training_assert(jsonb_array_length(result->'plan'->'training_units')=4,'A: one Guidance holds practice, studio, two home units');
 perform pg_temp.training_assert(result->'items'->0->'training_spec'->'exerciseSnapshot'->>'instructionReview'='reviewed','server derives reviewed instruction snapshot');
 perform pg_temp.training_assert(not(result->'items'->0 ? 'trainer_note'),'explicit program projection excludes private notes');
 perform pg_temp.training_error($q$select public.save_guidance_training_draft('d3000000-0000-4000-8000-000000000001',1,pg_temp.training_units(),'[]')$q$,'40001');
 perform pg_temp.training_error($q$update public.home_plans set training_units='[]' where id='d3000000-0000-4000-8000-000000000001'$q$,'42501');
 perform pg_temp.training_error($q$update public.home_plan_items set training_spec='{}' where id='e3000000-0000-4000-8000-000000000002'$q$,'42501');
 perform pg_temp.training_error($q$update public.home_plan_items set exercise_id='f3000000-0000-4000-8000-000000000002' where id='e3000000-0000-4000-8000-000000000002'$q$,'23514');
 perform pg_temp.training_error($q$update public.home_plan_items set video_url='https://example.invalid/unreviewed' where id='e3000000-0000-4000-8000-000000000002'$q$,'23514');
 changed:=pg_temp.training_units()||'[{"id":"empty","label":"Empty draft unit","form":"micro","when":"Later","setting":"home","executionContext":"independent"}]'::jsonb;
 result:=public.save_guidance_training_draft('d3000000-0000-4000-8000-000000000001',revision,changed,pg_temp.training_items());
 revision:=(result->'plan'->>'content_revision')::integer;
 perform pg_temp.training_error(format('select public.approve_home_plan_guidance(%L,%s)','d3000000-0000-4000-8000-000000000001',revision),'23514');
 prior_revision:=revision;
 changed:=jsonb_set(pg_temp.training_units(),'{0,label}','"A changed unit name"');
 result:=public.save_guidance_training_draft('d3000000-0000-4000-8000-000000000001',revision,changed,pg_temp.training_items());
 revision:=(result->'plan'->>'content_revision')::integer;
 perform pg_temp.training_assert(revision>prior_revision,'unit-only change advances exact content revision');
 changed:=jsonb_set(pg_temp.training_items(),'{0,exerciseId}','"f3000000-0000-4000-8000-000000000003"');
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,pg_temp.training_units(),%L::jsonb)','d3000000-0000-4000-8000-000000000001',revision,changed),'23514');
 -- Required enums/text and nested metadata must reject JSON null/wrong types.
 foreach path slice 1 in array array[array['0','form'],array['0','executionContext'],array['0','label'],array['0','when']] loop
  changed:=jsonb_set(pg_temp.training_units(),path,'null');
  perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,%L::jsonb,pg_temp.training_items())','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 end loop;
 changed:=jsonb_set(pg_temp.training_units(),'{0,form}','false');
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,%L::jsonb,pg_temp.training_items())','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 foreach path slice 1 in array array[array['0','trainingSpec','plannedSets','0','loadUnit']] loop
  changed:=jsonb_set(pg_temp.training_items(),path,'null');
  perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,pg_temp.training_units(),%L::jsonb)','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 end loop;
 changed:=jsonb_set(pg_temp.training_items(),'{0,trainingSpec,group,order}','null');
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,pg_temp.training_units(),%L::jsonb)','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 changed:=jsonb_set(pg_temp.training_items(),'{0,trainingSpec,variants,short,instruction}','123');
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,pg_temp.training_units(),%L::jsonb)','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 changed:=jsonb_set(pg_temp.training_items(),'{1,trainingSpec,requestedFields}','{"kind":"Only kind is insufficient"}');
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,pg_temp.training_units(),%L::jsonb)','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 changed:=jsonb_set(pg_temp.training_items(),'{2,trainingSpec,requestedFields}','{"status":"Next decision","repetitions":"Numeric logging does not belong to level one"}');
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,pg_temp.training_units(),%L::jsonb)','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 changed:=jsonb_set(pg_temp.training_items(),'{2,trainingSpec,requestedFields}','{}');
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,pg_temp.training_units(),%L::jsonb)','d3000000-0000-4000-8000-000000000001',revision,changed),'22023');
 perform public.approve_home_plan_guidance('d3000000-0000-4000-8000-000000000001',revision);
 perform public.publish_home_plan_guidance('d3000000-0000-4000-8000-000000000001');
 perform pg_temp.training_error($q$update public.home_plan_items set dosage='Changed' where id='e3000000-0000-4000-8000-000000000002'$q$,'23514');
 perform pg_temp.training_error($q$update public.home_plans set training_units='[]' where id='d3000000-0000-4000-8000-000000000001'$q$,'42501');
end $$;
-- Freeze TEST A: changing chronology must never revive an older exact binding.
-- Each scenario rolls back its own fictional changes, preserving the main suite.
do $$ declare decision text; mutation text; newer uuid; snapshot jsonb; begin
 foreach decision in array array['defer_or_refer','continue_guidance'] loop
  foreach mutation in array array['soft_delete','backdate'] loop
   begin
    perform set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
    perform public.save_pwd_workflow('c3000000-0000-4000-8000-000000000001',current_date+10,'Fictional goal','Meaning','Boundaries','New fictional decision',decision,'Explicit review required','[]'::jsonb);
    select id into newer from public.sessions where client_id='c3000000-0000-4000-8000-000000000001' and session_type='pwd' order by date desc,created_at desc,id desc limit 1;
    execute 'reset role'; -- privileged fictional maintenance; never remote
    if mutation='soft_delete' then
     update public.sessions set deleted_at=clock_timestamp() where id=newer;
    else
     update public.sessions set date=current_date-10 where id=newer;
    end if;
    perform set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
    execute 'set local role authenticated';
    snapshot:=public.client_portal_snapshot();
    perform pg_temp.training_assert(snapshot->'homePlan'='null'::jsonb and snapshot->>'guidanceRequiresTrainerConfirmation'='true','TEST A '||decision||'/'||mutation||': old START cannot reactivate portal');
    perform pg_temp.training_assert(public.current_guidance_training()->'plan'='null'::jsonb,'TEST A: old START cannot reactivate training');
    perform pg_temp.training_error($q$select public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','studio','11000000-0000-4000-9998-000000000001')$q$,'23514');
    perform set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
    perform pg_temp.training_error($q$update public.home_plans set qualification_invalidated_at=null where id='d3000000-0000-4000-8000-000000000001'$q$,'42501');
    execute 'reset role';
    perform pg_temp.training_assert((select count(*)=2 from public.sessions where client_id='c3000000-0000-4000-8000-000000000001' and session_type='pwd'),'TEST A: both decision records preserved');
    execute 'set local role authenticated';
    perform public.confirm_home_plan_qualification('d3000000-0000-4000-8000-000000000001',1);
    perform set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
    perform pg_temp.training_assert(public.current_guidance_training()->'plan'->>'id'='d3000000-0000-4000-8000-000000000001','TEST A: conscious confirmation restores exact program');
    raise exception 'rollback successful scenario' using errcode='ZX001';
   exception when sqlstate 'ZX001' then null;
   end;
  end loop;
 end loop;
end $$;
select 'TRAINING_FREEZE_TEST_A_PASS';

select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
do $$ declare current jsonb; started jsonb; saved jsonb; repeated jsonb; payload jsonb; changed jsonb; begin
 current:=public.current_guidance_training();
 perform pg_temp.training_assert(current->'plan'->>'id'='d3000000-0000-4000-8000-000000000001','client current authoritative program');
 perform pg_temp.training_error($q$select public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','practice','11000000-0000-4000-8000-000000000001')$q$,'23514');
 started:=public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','studio','11000000-0000-4000-8000-000000000002');
 perform pg_temp.training_assert(started->>'revision'='0','durable start has no invented performed values');
 payload:=pg_temp.training_payload();
 saved:=public.save_guidance_training_checkpoint((started->>'id')::uuid,0,'12000000-0000-4000-8000-000000000001',payload);
 repeated:=public.save_guidance_training_checkpoint((started->>'id')::uuid,0,'12000000-0000-4000-8000-000000000001',payload);
 perform pg_temp.training_assert(saved->>'id'=repeated->>'id' and repeated->>'alreadySaved'='true','idempotent response-loss retry');
 perform pg_temp.training_assert(saved->'payload'->'items'->0->'sets'->0->>'load'='0','explicit zero is preserved');
 changed:=jsonb_set(payload,'{items,0,sets,0,repetitions}','99');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,0,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000001',changed),'22023');
 changed:=jsonb_set(payload,'{items,0,sets,0,confirmed}','false');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,1,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',changed),'22023');
 changed:=jsonb_set(payload,'{items,0,sets,0,repetitions}','null');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,1,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',changed),'22023');
 changed:=jsonb_set(payload,'{items,0,sets,0,loadUnit}','null');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,1,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',changed),'22023');
 changed:=jsonb_set(payload,'{items,0,sets,0,kind}','null');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,1,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',changed),'22023');
 changed:=jsonb_set(payload,'{status}','null');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,1,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',changed),'22023');
 changed:=jsonb_set(payload,'{items,0,variant}','null');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,1,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',changed),'22023');
 changed:=jsonb_set(payload,'{items,0,clientEffortTranscribed}','null');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,1,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',changed),'22023');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,0,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000002',payload),'40001');
 payload:=jsonb_set(payload,'{status}','"stopped"');
 saved:=public.save_guidance_training_checkpoint((started->>'id')::uuid,1,'12000000-0000-4000-8000-000000000002',payload);
 perform pg_temp.training_assert(saved->>'revision'='2' and saved->>'predecessor_id'='12000000-0000-4000-8000-000000000001','partial checkpoint and stop append exact lineage');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,2,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000003',payload),'23514');
 payload:=jsonb_set(payload,'{items,0,sets,1,repetitions}','7');
 saved:=public.correct_guidance_training_execution((started->>'id')::uuid,2,'12000000-0000-4000-8000-000000000003','Fictional correction of stated repetitions',payload);
 perform pg_temp.training_assert(saved->>'revision'='3' and saved->>'kind'='correction','correction appends rather than overwriting');
 perform pg_temp.training_assert(public.guidance_training_history()->0->'checkpoints'->1->'payload'->'items'->0->'sets'->1->>'repetitions'='8','original source remains eight');
 perform pg_temp.training_assert(public.guidance_training_history()->0->'latest_payload'->'items'->0->'sets'->1->>'repetitions'='7','corrected source is seven');
 perform public.save_client_contact_request('e3000000-0000-4000-8000-000000000002','d3000000-0000-4000-8000-000000000001','Fictional question about this exact instruction','13000000-0000-4000-8000-000000000001');
 perform pg_temp.training_assert(jsonb_array_length(public.client_contact_requests())=1,'question reuses existing separate contact source');
 -- Minimal level-one source has status and no invented sets or required note.
 started:=public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','home-a','11000000-0000-4000-8000-000000000005');
 payload:=jsonb_build_object('status','completed','occurredAt',clock_timestamp(),'items','[{"itemId":"e3000000-0000-4000-8000-000000000003","variant":"standard","status":"done_as_planned"}]'::jsonb);
 saved:=public.save_guidance_training_checkpoint((started->>'id')::uuid,0,'12000000-0000-4000-8000-000000000007',payload);
 perform pg_temp.training_assert(not(saved->'payload'->'items'->0 ? 'sets') and not(saved->'payload'->'items'->0 ? 'note'),'level one status-only is valid without numeric collection');
end $$;
-- Cross-client and trainer AAL1 denial, direct writes and source mutation denied.
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_executions),'RLS cross-client read denied');
select pg_temp.training_error($q$select public.guidance_training_history('c3000000-0000-4000-8000-000000000001')$q$,'42501');
select pg_temp.training_error($q$select public.save_guidance_training_checkpoint('11000000-0000-4000-8000-000000000002',3,'12000000-0000-4000-8000-000000000004',pg_temp.training_payload())$q$,'42501');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_error($q$select public.guidance_training_program('d3000000-0000-4000-8000-000000000001')$q$,'42501');
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_executions),'RLS trainer AAL1 read denied');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_error($q$select public.guidance_training_program('d3000000-0000-4000-8000-000000000001')$q$,'42501');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$ declare cloned public.home_plans%rowtype; program jsonb; decision jsonb; started jsonb; payload jsonb; session_identity uuid; begin
 decision:=public.record_guidance_training_decision('c3000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000002',3,'Private fictional interpretation','Explicit trainer decision to simplify','14000000-0000-4000-8000-000000000001');
 perform pg_temp.training_assert(decision->>'checkpoint_id'='12000000-0000-4000-8000-000000000003','decision binds exact reviewed checkpoint');
 perform pg_temp.training_assert(public.record_guidance_training_decision('c3000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000002',3,'Private fictional interpretation','Explicit trainer decision to simplify','14000000-0000-4000-8000-000000000001')=decision,'same decision submission returns exact original record');
 perform pg_temp.training_error($q$select public.record_guidance_training_decision('c3000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000002',3,'Changed private meaning','Explicit trainer decision to simplify','14000000-0000-4000-8000-000000000001')$q$,'22023');
 insert into public.sessions(client_id,date,session_type,trainer_observation) values('c3000000-0000-4000-8000-000000000001',current_date,'session','Separate fictional trainer observation') returning id into session_identity;
 started:=public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','home-b','11000000-0000-4000-8000-000000000003',session_identity);
 perform pg_temp.training_assert(started->>'session_id'=session_identity::text,'coached execution references existing Session');
 payload:=jsonb_set(pg_temp.training_payload(),'{items,0,itemId}','"e3000000-0000-4000-8000-000000000004"');
 perform pg_temp.training_error(format('select public.save_guidance_training_checkpoint(%L,0,%L,%L::jsonb)',started->>'id','12000000-0000-4000-8000-000000000005',payload),'22023');
 payload:=jsonb_set(payload,'{items,0,clientEffortTranscribed}','true');
 perform pg_temp.training_assert(public.save_guidance_training_checkpoint((started->>'id')::uuid,0,'12000000-0000-4000-8000-000000000005',payload)->>'effort_source'='client_reported','trainer-transcribed effort remains client statement');
 payload:=jsonb_build_object('status','completed','occurredAt',clock_timestamp(),'items',jsonb_build_array(jsonb_build_object('itemId','e3000000-0000-4000-8000-000000000004','variant','standard','status','done_as_planned','note','TRAINER_PRIVATE_TEST_SENTINEL')));
 perform public.save_guidance_training_checkpoint((started->>'id')::uuid,1,'12000000-0000-4000-8000-000000000006',payload);
 perform pg_temp.training_assert(jsonb_array_length(public.guidance_training_history('c3000000-0000-4000-8000-000000000001'))=3,'trainer sees studio/self common history');
 cloned:=public.clone_home_plan_guidance('d3000000-0000-4000-8000-000000000001');
 program:=public.guidance_training_program(cloned.id);
 perform pg_temp.training_assert(jsonb_array_length(program->'plan'->'training_units')=4 and program->'items'->0->'training_spec' ? 'exerciseSnapshot','clone preserves exact instruction and units in new unapproved draft');
 perform public.approve_home_plan_guidance(cloned.id,cloned.content_revision);
 perform public.publish_home_plan_guidance(cloned.id);
 perform pg_temp.training_error($q$select public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','studio','11000000-0000-4000-8000-000000000004')$q$,'23514');
 perform pg_temp.training_assert(public.guidance_training_history('c3000000-0000-4000-8000-000000000001')->1->>'release_version'='1','history retains exact v1 after v2 publication');
end $$;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert(jsonb_array_length(public.guidance_training_history())=2,'client does not read trainer-entered execution');
select pg_temp.training_assert(position('TRAINER_PRIVATE_TEST_SENTINEL' in public.guidance_training_history()::text)=0,'private trainer note never enters client history');
select pg_temp.training_assert(public.guidance_training_history()->0->'decisions'='[]'::jsonb,'private interpretation never enters client history');
-- Variant A: client_portal_snapshot and current_guidance_training active under START; ordinary Review keeps qualification
select pg_temp.training_assert((public.client_portal_snapshot()->'homePlan'->>'id') is not null,'active START exposes homePlan in client portal');
select pg_temp.training_assert((public.current_guidance_training()->'plan'->>'id') is not null,'active START exposes current_guidance_training');
select set_config('pg_temp.v2_id',public.current_guidance_training()->'plan'->>'id',true);
select public.start_guidance_training_execution(
 current_setting('pg_temp.v2_id')::uuid,
 'home-a',
 '11000000-0000-4000-8888-000000000001'
);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$
declare
 cloned public.home_plans%rowtype; snap jsonb; rev integer; band_item jsonb; bad_set jsonb;
 v2_id uuid; idx integer; page1 jsonb; page2 jsonb; last_row jsonb; seen_ids uuid[];
 extra_id uuid:='e3000000-0000-4000-8000-000000000099';
begin
 -- Ordinary Review (session_type='session') must NOT lose qualification or force re-PWD
 insert into public.sessions(client_id,date,session_type,trainer_observation) values('c3000000-0000-4000-8000-000000000001',current_date,'session','Ordinary review session');
 select id into v2_id from public.home_plans where client_id='c3000000-0000-4000-8000-000000000001' and status='active' and deleted_at is null;
 perform pg_temp.training_assert((public.trainer_guidance_snapshot('c3000000-0000-4000-8000-000000000001')->'startGate'->>'allowed')='true','ordinary Review keeps PWD qualification');
 perform pg_temp.training_assert(coalesce((public.guidance_training_program(v2_id)->>'guidanceRequiresTrainerConfirmation')::boolean,true)=false,'ordinary Review preserves exact plan binding');

 -- Draft item deletion, cloned draft editing without mutating history, and band_label resistance
 cloned:=public.clone_home_plan_guidance(v2_id);
 snap:=public.guidance_training_program(cloned.id);
 rev:=(snap->'plan'->>'content_revision')::integer;
 band_item:=jsonb_build_object(
  'id',extra_id,'unitId','home-a','exerciseId','f3000000-0000-4000-8000-000000000001',
  'name','Fictional band row','dosage','3x10','clientCue','Fictional band cue','stopCriteria','Stop',
  'sortOrder',5,'useVideo',false,
  'trainingSpec',jsonb_build_object(
   'unitId','home-a','recordingLevel',2,
   'requestedFields','{"status":"Decision","load":"Band tracking"}'::jsonb,
   'plannedSets','[{"kind":"working","repetitionsMin":8,"repetitionsMax":12,"loadUnit":"band_label","bandLabel":"Guma czerwona"}]'::jsonb,
   'variants','{"substitute":{"label":"Subst","instruction":"Fictional subst","stopCriteria":"Stop subst","exerciseId":"f3000000-0000-4000-8000-000000000002","plannedSets":[{"kind":"working","repetitionsMin":6}]}}'::jsonb
  )
 );
 snap:=public.save_guidance_training_draft(
  cloned.id,
  rev,
  snap->'plan'->'training_units',
  (select jsonb_agg(jsonb_build_object(
   'id',x->>'id',
   'unitId',x->'training_spec'->>'unitId',
   'exerciseId',x->>'exercise_id',
   'name',x->>'name',
   'dosage',x->>'dosage',
   'frequency',x->>'frequency',
   'clientCue',x->>'client_cue',
   'stopCriteria',x->>'stop_criteria',
   'useVideo',(x->>'video_url') is not null,
   'sortOrder',(x->>'sort_order')::integer,
   'trainingSpec',x->'training_spec'
  )) from jsonb_array_elements(snap->'items') x) || jsonb_build_array(band_item)
 );
 rev:=(snap->'plan'->>'content_revision')::integer;
 perform pg_temp.training_assert(jsonb_array_length(snap->'items')=5,'added item with band_label saved in cloned draft');
 perform pg_temp.training_assert((snap->'items'->4->'training_spec'->'variants'->'substitute'->>'inheritBaseCue')='false','substitute defaults inheritBaseCue to false');

 -- Reject mixing band_label with numeric load or omitting bandLabel
 bad_set:=jsonb_set(band_item,'{trainingSpec,plannedSets,0}','{"kind":"working","load":5,"loadUnit":"band_label","bandLabel":"Guma"}'::jsonb);
 perform pg_temp.training_error(format('select public.save_guidance_training_draft(%L,%s,%L::jsonb,%L::jsonb)',cloned.id,rev,snap->'plan'->'training_units',jsonb_build_array(bad_set)),'22023');

 -- Delete the accidentally added item from unapproved cloned draft without touching published history
 snap:=public.save_guidance_training_draft(
  cloned.id,
  rev,
  snap->'plan'->'training_units',
  (select jsonb_agg(jsonb_build_object(
   'id',x->>'id',
   'unitId',x->'training_spec'->>'unitId',
   'exerciseId',x->>'exercise_id',
   'name',x->>'name',
   'dosage',x->>'dosage',
   'frequency',x->>'frequency',
   'clientCue',x->>'client_cue',
   'stopCriteria',x->>'stop_criteria',
   'useVideo',(x->>'video_url') is not null,
   'sortOrder',(x->>'sort_order')::integer,
   'trainingSpec',x->'training_spec'
  )) from jsonb_array_elements(snap->'items') x where (x->>'id')::uuid<>extra_id)
 );
 rev:=(snap->'plan'->>'content_revision')::integer;
 perform pg_temp.training_assert(jsonb_array_length(snap->'items')=4,'deleted saved item from unapproved draft');
 perform pg_temp.training_assert((select count(*)=4 from public.home_plan_items where home_plan_id=v2_id and status='active'),'active v2 untouched while editing cloned draft');

 -- Bounded keyset pagination >50 rows
 for idx in 1..55 loop
  perform public.start_guidance_training_execution(v2_id,'home-b',('11000000-0000-4000-9000-'||lpad(idx::text,12,'0'))::uuid,null);
 end loop;
 page1:=public.guidance_training_history('c3000000-0000-4000-8000-000000000001',50,null,null);
 perform pg_temp.training_assert(jsonb_array_length(page1)=50,'history page 1 bounded at 50');
 last_row:=page1->49;
 page2:=public.guidance_training_history('c3000000-0000-4000-8000-000000000001',50,(last_row->>'started_at')::timestamptz,(last_row->>'id')::uuid);
 perform pg_temp.training_assert(jsonb_array_length(page2)=9,'history page 2 returns remaining 9 of 59 rows');
 select array_agg((x.value->>'id')::uuid) into seen_ids from (select value from jsonb_array_elements(page1) union all select value from jsonb_array_elements(page2)) x;
 perform pg_temp.training_assert((select count(distinct u)=59 from unnest(seen_ids) u),'zero overlap and zero skips across >50 pages');

 -- Variant A: Loss of qualification (START_CONDITIONAL / DEFER_CONSULT) overrides publication_history immediately
 perform public.save_pwd_workflow('c3000000-0000-4000-8000-000000000001',current_date+1,'Fictional goal','Meaning','Boundaries','Conditional check needed','clarify_or_observe','Wait for clarification','[]'::jsonb);
 perform pg_temp.training_assert((public.trainer_guidance_snapshot('c3000000-0000-4000-8000-000000000001')->'startGate'->>'allowed')='false'
  and (public.trainer_guidance_snapshot('c3000000-0000-4000-8000-000000000001')->'startGate'->>'decisionClass')='START_CONDITIONAL','START_CONDITIONAL blocks qualification despite publication history');
 perform pg_temp.training_error(format('select public.clone_home_plan_guidance(%L)',v2_id),'23514');
 perform pg_temp.training_error(format('select public.start_guidance_training_execution(%L,%L,%L,null)',v2_id,'home-b','11000000-0000-4000-9999-000000000001'),'23514');

 -- DEFER_CONSULT blocks too
 perform public.save_pwd_workflow('c3000000-0000-4000-8000-000000000001',current_date+2,'Fictional goal','Meaning','Boundaries','Refer elsewhere','defer_or_refer','Pause guidance','[]'::jsonb);
 perform pg_temp.training_assert((public.trainer_guidance_snapshot('c3000000-0000-4000-8000-000000000001')->'startGate'->>'decisionClass')='DEFER_CONSULT','DEFER_CONSULT mapped cleanly');
end $$;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((public.client_portal_snapshot()->'homePlan')='null'::jsonb and (public.client_portal_snapshot()->>'guidanceStoppedByQualification')='true','loss of qualification stops presenting stale homePlan in portal');
select pg_temp.training_assert((public.current_guidance_training()->'plan')='null'::jsonb and (public.current_guidance_training()->>'guidanceStoppedByQualification')='true','loss of qualification clears current_guidance_training');
select pg_temp.training_error($q$select public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','studio','11000000-0000-4000-9999-000000000002')$q$,'23514');
select pg_temp.training_error(
 format($q$select public.save_guidance_training_checkpoint(%L,0,'12000000-0000-4000-8888-000000000001',%L::jsonb)$q$,
  '11000000-0000-4000-8888-000000000001'::uuid,
  pg_temp.training_payload('completed')),
 '23514'
);
-- Client can still read historical executions and append factual correction without reactivating old plan
select pg_temp.training_assert(jsonb_array_length(public.guidance_training_history())=3,'client keeps permitted history when qualification lost');
select pg_temp.training_assert((public.correct_guidance_training_execution('11000000-0000-4000-8000-000000000002',3,'12000000-0000-4000-8000-000000000099','Factual note after stop',pg_temp.training_payload('completed'))->>'kind')='correction','historical correction still allowed');
select pg_temp.training_assert(not exists(select 1 from public.home_plans where id='d3000000-0000-4000-8000-000000000001' and status='active'),'correction never reactivates archived plan');
-- Blocker 1 Test A: START #2 alone MUST NOT automatically reactivate the old program
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select public.save_pwd_workflow('c3000000-0000-4000-8000-000000000001',current_date+3,'Fictional goal','Meaning','Boundaries','Re-qualified START #2','continue_guidance','Resume only after explicit trainer confirmation','[]'::jsonb);
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((public.client_portal_snapshot()->'homePlan')='null'::jsonb and (public.client_portal_snapshot()->>'guidanceStoppedByQualification')='false' and (public.client_portal_snapshot()->>'guidanceRequiresTrainerConfirmation')='true','START #2 alone must NOT reactivate old homePlan');
select pg_temp.training_assert((public.current_guidance_training()->'plan')='null'::jsonb and (public.current_guidance_training()->>'guidanceRequiresTrainerConfirmation')='true','START #2 alone must NOT expose stale plan in current_guidance_training');
select pg_temp.training_error(
 format($q$select public.start_guidance_training_execution(%L,'home-a','11000000-0000-4000-9999-000000000003')$q$,
  current_setting('pg_temp.v2_id')::uuid),
 '23514'
);
select pg_temp.training_error(
 format($q$select public.save_guidance_training_checkpoint(%L,0,'12000000-0000-4000-8888-000000000002',%L::jsonb)$q$,
  '11000000-0000-4000-8888-000000000001'::uuid,
  pg_temp.training_payload('completed')),
 '23514'
);
-- Conscious trainer confirmation binds exact PWD #2 version hash and restores active program
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$ declare active_id uuid; active_rel integer; pwd2_id uuid; begin
 select id,release_version into active_id,active_rel from public.home_plans where client_id='c3000000-0000-4000-8000-000000000001' and status='active' and deleted_at is null;
 perform pg_temp.training_error(format('select public.confirm_home_plan_qualification(%L,%s)',active_id,active_rel+9),'40001');
 perform public.confirm_home_plan_qualification(active_id,active_rel);
 select qualified_pwd_session_id into pwd2_id from public.home_plans where id=active_id;
 perform pg_temp.training_assert(pwd2_id=(public.trainer_guidance_snapshot('c3000000-0000-4000-8000-000000000001')->'startGate'->>'pwdSessionId')::uuid,'confirmed program bound to START #2 session');
end $$;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((public.client_portal_snapshot()->'homePlan'->>'id') is not null and (public.current_guidance_training()->'plan'->>'id') is not null,'trainer confirmation activates program for exact PWD #2 version');
-- In-place edit on PWD #2 session (same ID & START label) breaks exact version digest binding until re-confirmed
reset role;
update public.sessions set trainer_observation='Edited clinical observation in place', client_next_step='Edited next step note without new session', updated_at=clock_timestamp()
 where id=(select qualified_pwd_session_id from public.home_plans where client_id='c3000000-0000-4000-8000-000000000001' and status='active' and deleted_at is null);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((public.current_guidance_training()->'plan')='null'::jsonb and (public.current_guidance_training()->>'guidanceRequiresTrainerConfirmation')='true','in-place PWD edit invalidates version binding despite same session id');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select public.confirm_home_plan_qualification((select id from public.home_plans where client_id='c3000000-0000-4000-8000-000000000001' and status='active' and deleted_at is null),null);
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((public.current_guidance_training()->'plan'->>'id') is not null,'re-confirmation binds edited PWD digest cleanly');
select pg_temp.training_error($q$update public.guidance_training_checkpoints set payload='{}' where id='12000000-0000-4000-8000-000000000001'$q$,'42501');
-- Explicit security verification: unauthorized authenticated user (even after setting session flag) CANNOT delete or update history!
select set_config('studio_las.lifecycle_erasure','approved_retention_or_erasure',true);
select pg_temp.training_error($q$delete from public.guidance_training_checkpoints where id='12000000-0000-4000-8000-000000000001'$q$,'42501');
select pg_temp.training_error($q$delete from public.guidance_training_executions where id='11000000-0000-4000-8000-000000000002'$q$,'42501');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select set_config('studio_las.lifecycle_erasure','approved_retention_or_erasure',true);
select pg_temp.training_error($q$delete from public.guidance_training_checkpoints where id='12000000-0000-4000-8000-000000000001'$q$,'42501');
select pg_temp.training_error($q$delete from public.guidance_training_executions where id='11000000-0000-4000-8000-000000000002'$q$,'42501');
select set_config('studio_las.lifecycle_erasure','',true);
reset role;
-- Even an owner mutation cannot silently rewrite or update history, EVEN when lifecycle_erasure flag is set (UPDATE always blocked!).
select pg_temp.training_error($q$update public.guidance_training_checkpoints set payload='{}' where id='12000000-0000-4000-8000-000000000001'$q$,'23514');
do $$ begin
 perform set_config('studio_las.lifecycle_erasure','approved_retention_or_erasure',true);
 perform pg_temp.training_error($q$update public.guidance_training_checkpoints set payload='{}' where id='12000000-0000-4000-8000-000000000001'$q$,'23514');
 perform set_config('studio_las.lifecycle_erasure','',true);
end $$;
select pg_temp.training_error($q$delete from public.guidance_training_executions where id='11000000-0000-4000-8000-000000000002'$q$,'23514');
-- Approved Architecture 13 lifecycle erasure flag allows cascading retention deletion cleanly.
do $$ begin
 perform set_config('studio_las.lifecycle_erasure','approved_retention_or_erasure',true);
 delete from public.guidance_training_executions where id='11000000-0000-4000-9000-000000000055';
 perform set_config('studio_las.lifecycle_erasure','',true);
end $$;
select pg_temp.training_assert(not exists(select 1 from public.guidance_training_executions where id='11000000-0000-4000-9000-000000000055'),'approved lifecycle erasure removes targeted execution cleanly');
update public.client_users set status='revoked' where client_id='c3000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_error($q$select public.guidance_training_history()$q$,'42501');
select pg_temp.training_error($q$select public.start_guidance_training_execution('d3000000-0000-4000-8000-000000000001','studio','11000000-0000-4000-8000-000000000002')$q$,'42501');
reset role;
select pg_temp.training_assert((select count(*)=4 from public.guidance_training_checkpoints where execution_id='11000000-0000-4000-8000-000000000002'),'no duplicates after retry and corrections');
select pg_temp.training_assert((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.guidance_training_executions'::regclass),'RLS enabled and forced');
select pg_temp.training_assert(not has_function_privilege('anon','public.current_guidance_training()','execute'),'anonymous RPC denied');
select pg_temp.training_assert(not has_function_privilege('authenticated','private.training_append_checkpoint(uuid,integer,uuid,jsonb,text,boolean)','execute'),'private write helper cannot be called directly');
select 'GUIDANCE_TRAINING_T1_SQL_PASS';
rollback;
