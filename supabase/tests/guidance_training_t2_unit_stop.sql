-- Additional LOCAL rollback cases after the unchanged owner's countertest.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.start_guidance_training_execution('d4000000-0000-4000-8000-000000000001','home-a','16000000-0000-4000-8000-000000000003');
select public.save_guidance_training_checkpoint('16000000-0000-4000-8000-000000000003',0,'17000000-0000-4000-8000-000000000003',jsonb_set(pg_temp.t2_payload('stopped'),'{items}','[]'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=1 from public.guidance_training_attention_sources where execution_id='16000000-0000-4000-8000-000000000003' and item_id is null and review_reason='stopped'),'empty items stop is one unit source');
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.correct_guidance_training_execution('16000000-0000-4000-8000-000000000003',1,'17000000-0000-4000-8000-000000000004','FIKCJA empty stop correction',pg_temp.t2_payload('completed','not_done'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=1 from public.guidance_training_attention_sources where execution_id='16000000-0000-4000-8000-000000000003' and id='16000000-0000-4000-8000-000000000003/home-a' and item_id is null and review_reason='corrected' and revision=2),'empty stop correction keeps unit identity');
select pg_temp.training_assert((select count(*)=0 from public.guidance_training_attention_sources where execution_id='14000000-0000-4000-8000-000000000003' and review_reason is not null),'ordinary completed not_done remains quiet');
reset role;
select 'T2_UNIT_STOP_EXTENSION_PASS';
