-- T2 extensions to the T1 fixture in the same local-only rollback.
reset role;
select set_config('request.jwt.claims','{}',true);
select private.training_validate_set('{"kind":"working","loadUnit":"bodyweight","repetitionsMin":6,"repetitionsMax":8}',true);
select private.training_validate_set('{"kind":"working","loadUnit":"bodyweight","confirmed":true}',false,'{"load":"purpose"}');
select pg_temp.training_error($q$select private.training_validate_set('{"kind":"working","loadUnit":"bodyweight","confirmed":true}',false,'{}')$q$,'22023');
select pg_temp.training_error($q$select private.training_validate_set('{"kind":"working","loadUnit":"kg"}',true)$q$,'22023');
select pg_temp.training_error($q$select private.training_validate_set('{"kind":"working","loadUnit":"band_label","load":0,"bandLabel":"guma"}',true)$q$,'22023');

insert into public.clients(id,owner_trainer_id,name) values('c4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','FIKCJA T2 LOCAL');
insert into public.client_users(client_id,user_id,status) values('c4000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000002','active');
create temporary table t2_metadata(plan_hash text, reviewed_key text);
grant select,insert,update on t2_metadata to authenticated;
create function pg_temp.t2_payload(state text,item_state text default 'done_as_planned',variant text default 'standard') returns jsonb language sql as $$
 select jsonb_build_object('status',state,'occurredAt',transaction_timestamp(),'items',jsonb_build_array(
 jsonb_build_object('itemId','e4000000-0000-4000-8000-000000000001','variant',variant,'status',item_state,
 'sets',case when item_state='not_done' then '[]'::jsonb else '[{"kind":"working","loadUnit":"bodyweight","confirmed":true},{"kind":"working","loadUnit":"kg","load":3,"confirmed":true},{"kind":"working","loadUnit":"lb","load":0,"confirmed":true},{"kind":"working","loadUnit":"band_label","bandLabel":"FIKCJA actual guma","confirmed":true},{"kind":"working","repetitions":2,"confirmed":true}]'::jsonb end)));
$$;
create function pg_temp.t2_signal_key() returns text language sql as $$
 select 'training-execution-review::training-execution::'||left(occurred_at,10)||'::'||replace(id,'/','%2F')||'::'||replace(source_revision,'/','%2F')
 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000001';
$$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select public.save_pwd_workflow('c4000000-0000-4000-8000-000000000001','2026-12-03','FIKCJA T2 goal','FIKCJA','FIKCJA','FIKCJA START','continue_guidance','FIKCJA','[]');
insert into public.home_plans(id,client_id,title,focus,guidance_channel,status) values('d4000000-0000-4000-8000-000000000001','c4000000-0000-4000-8000-000000000001','FIKCJA T2','FIKCJA','app','draft');
do $$ declare item jsonb; rev integer; begin
 item:=pg_temp.training_item('e4000000-0000-4000-8000-000000000001','home-a',2);
 item:=jsonb_set(item,'{trainingSpec,plannedSets}','[
 {"kind":"working","loadUnit":"bodyweight","repetitionsMin":6,"repetitionsMax":8},
 {"kind":"working","loadUnit":"kg","load":12},{"kind":"working","loadUnit":"lb","load":0},
 {"kind":"working","loadUnit":"band_label","bandLabel":"FIKCJA guma"},
 {"kind":"working","repetitionsMin":2}]');
 item:=jsonb_set(item,'{trainingSpec,variants,short,plannedSets}','[{"kind":"working","loadUnit":"bodyweight","repetitionsMin":2}]');
 select content_revision into rev from public.home_plans where id='d4000000-0000-4000-8000-000000000001';
 perform public.save_guidance_training_draft('d4000000-0000-4000-8000-000000000001',rev,jsonb_build_array(pg_temp.training_units()->2),jsonb_build_array(item));
 perform pg_temp.training_assert((select training_spec->'plannedSets'->0->>'loadUnit'='bodyweight' and not(training_spec->'plannedSets'->0 ? 'load') from public.home_plan_items where id='e4000000-0000-4000-8000-000000000001'),'T2 bodyweight survives server draft read without invented number');
 perform pg_temp.training_assert((select training_spec->'variants'->'short'->'plannedSets'->0->>'loadUnit'='bodyweight' from public.home_plan_items where id='e4000000-0000-4000-8000-000000000001'),'T2 bodyweight variant survives');
 select content_revision into rev from public.home_plans where id='d4000000-0000-4000-8000-000000000001';
 perform public.approve_home_plan_guidance('d4000000-0000-4000-8000-000000000001',rev);
 perform public.publish_home_plan_guidance('d4000000-0000-4000-8000-000000000001');
 insert into t2_metadata(plan_hash) select md5(to_jsonb(p)::text) from public.home_plans p where id='d4000000-0000-4000-8000-000000000001';
end $$;

select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert(public.current_guidance_training()->'items'->0->'training_spec'->'plannedSets'->0->>'loadUnit'='bodyweight','T2 client reads exact bodyweight publication');
select public.start_guidance_training_execution('d4000000-0000-4000-8000-000000000001','home-a','14000000-0000-4000-8000-000000000001');
select public.save_guidance_training_checkpoint('14000000-0000-4000-8000-000000000001',0,'15000000-0000-4000-8000-000000000001',pg_temp.t2_payload('in_progress','changed_or_partial'));
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources),'T2 client cannot read trainer projection');
do $$ declare sets jsonb; begin
 sets:=public.guidance_training_history()->0->'latest_payload'->'items'->0->'sets';
 perform pg_temp.training_assert(sets->0->>'loadUnit'='bodyweight' and not(sets->0 ? 'load'),'T2 actual bodyweight-only series survives client SQL history read');
 perform pg_temp.training_assert(sets->1->>'loadUnit'='kg' and sets->1->>'load'='3','T2 actual kg survives history read');
 perform pg_temp.training_assert(sets->2->>'loadUnit'='lb' and sets->2->>'load'='0','T2 actual zero lb remains zero, not absence');
 perform pg_temp.training_assert(sets->3->>'loadUnit'='band_label' and sets->3->>'bandLabel'='FIKCJA actual guma' and not(sets->3 ? 'load'),'T2 actual band label has no invented kg');
 perform pg_temp.training_assert(not(sets->4 ? 'load') and not(sets->4 ? 'loadUnit'),'T2 actual unspecified load stays absent');
end $$;

select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000001' and review_reason is not null),'T2 technical partial checkpoint is not an alert');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.save_guidance_training_checkpoint('14000000-0000-4000-8000-000000000001',1,'15000000-0000-4000-8000-000000000002',pg_temp.t2_payload('stopped','changed_or_partial'));
select public.save_guidance_training_checkpoint('14000000-0000-4000-8000-000000000001',1,'15000000-0000-4000-8000-000000000002',pg_temp.t2_payload('stopped','changed_or_partial'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=1 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000001' and review_reason='stopped' and item_id='e4000000-0000-4000-8000-000000000001' and revision=2 and release_version=1),'T2 exact action/release/revision stop, no retry duplicate');
insert into trainer_signal_reviews(client_id,signal_key,outcome,actor_profile_id)
 values('c4000000-0000-4000-8000-000000000001',pg_temp.t2_signal_key(),'noted_no_change','b3000000-0000-4000-8000-000000000001');
update t2_metadata set reviewed_key=pg_temp.t2_signal_key();
select pg_temp.training_assert((select md5(to_jsonb(p)::text)=(select plan_hash from t2_metadata) from public.home_plans p where id='d4000000-0000-4000-8000-000000000001'),'T2 review leaves exact published programme unchanged');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.correct_guidance_training_execution('14000000-0000-4000-8000-000000000001',2,'15000000-0000-4000-8000-000000000003','FIKCJA T2 correction',pg_temp.t2_payload('stopped','changed_or_partial'));
select public.correct_guidance_training_execution('14000000-0000-4000-8000-000000000001',3,'15000000-0000-4000-8000-000000000004','FIKCJA T2 factual correction of interruption',pg_temp.t2_payload('completed','done_as_planned'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert(pg_temp.t2_signal_key()<>(select reviewed_key from t2_metadata),'T2 correction cannot inherit old acknowledgement');
select pg_temp.training_assert((select review_reason='corrected' and revision=4 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000001'),'T2 corrected interruption still needs explicit review of new source');
select pg_temp.training_assert((select count(*)=4 from public.guidance_training_checkpoints where execution_id='14000000-0000-4000-8000-000000000001'),'T2 correction keeps original and all checkpoints');

select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.correct_guidance_training_execution('14000000-0000-4000-8000-000000000001',4,'15000000-0000-4000-8000-000000000007','FIKCJA correction reopens historical record',pg_temp.t2_payload('in_progress','done_as_planned'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select review_reason='corrected' and revision=5 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000001'),'T2 explicit correction to in-progress cannot hide a prior interruption');

select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.start_guidance_training_execution('d4000000-0000-4000-8000-000000000001','home-a','14000000-0000-4000-8000-000000000002');
select public.save_guidance_training_checkpoint('14000000-0000-4000-8000-000000000002',0,'15000000-0000-4000-8000-000000000005',pg_temp.t2_payload('completed','done_as_planned','short'));
select public.start_guidance_training_execution('d4000000-0000-4000-8000-000000000001','home-a','14000000-0000-4000-8000-000000000003');
select public.save_guidance_training_checkpoint('14000000-0000-4000-8000-000000000003',0,'15000000-0000-4000-8000-000000000006',pg_temp.t2_payload('completed','not_done'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources where execution_id in ('14000000-0000-4000-8000-000000000002','14000000-0000-4000-8000-000000000003') and review_reason is not null),'T2 agreed short variant and ordinary nonexecution stay quiet');
-- Removed source items still have exact action identity under the correction.
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.correct_guidance_training_execution('14000000-0000-4000-8000-000000000001',5,'15000000-0000-4000-8000-000000000008','FIKCJA correction removes an item',jsonb_set(pg_temp.t2_payload('completed'),'{items}','[]'));
select public.start_guidance_training_execution('d4000000-0000-4000-8000-000000000001','home-a','14000000-0000-4000-8000-000000000004');
select public.save_guidance_training_checkpoint('14000000-0000-4000-8000-000000000004',0,'15000000-0000-4000-8000-000000000009',pg_temp.t2_payload('in_progress','changed_or_partial'));
select public.save_guidance_training_checkpoint('14000000-0000-4000-8000-000000000004',1,'15000000-0000-4000-8000-000000000010',pg_temp.t2_payload('completed'));
select public.correct_guidance_training_execution('14000000-0000-4000-8000-000000000004',2,'15000000-0000-4000-8000-000000000011','FIKCJA routine timestamp correction',pg_temp.t2_payload('completed'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select review_reason='corrected' and item_id='e4000000-0000-4000-8000-000000000001' and revision=6 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000001'),'T2 correction removing a previously significant item preserves exact source');
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000004' and review_reason is not null),'T2 technical in-progress change cannot turn a routine correction into an alert');
select pg_temp.training_error($q$update public.guidance_training_attention_sources set review_reason=null$q$,'55000');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources),'T2 trainer AAL1 cannot read projection');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources where client_id='c4000000-0000-4000-8000-000000000001'),'T2 unrelated trainer denied');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources),'T2 foreign client denied');
reset role;
select pg_temp.training_assert(not has_table_privilege('authenticated','public.guidance_training_attention_sources','update'),'T2 projection has no authenticated UPDATE grant');
select pg_temp.training_assert(not has_table_privilege('anon','public.guidance_training_attention_sources','select'),'T2 anonymous projection denied');
select pg_temp.training_assert(not exists(select 1 from information_schema.columns where table_schema='public' and table_name='guidance_training_attention_sources' and column_name in ('payload','latest_payload','instruction_snapshot','interpretation','decision')),'T2 projection transfers only metadata');
select pg_temp.training_assert(private.training_library_matches('guma',jsonb_populate_record(null::public.exercises,'{"name":"Opór gumy","aliases":["bezpieczny alias"]}')),'T2 guma matches gumy');
select pg_temp.training_assert(private.training_library_matches('krzeslo',jsonb_populate_record(null::public.exercises,'{"name":"Ruch","aliases":["wstawanie z krzesła"]}')),'T2 normalized Polish alias search');
select 'GUIDANCE_TRAINING_T2_SQL_PASS';


