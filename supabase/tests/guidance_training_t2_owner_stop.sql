-- PREPARED ONLY / NOT RUN ON POSTGRESQL.
-- Append inside the SAME LOCAL rollback transaction AFTER guidance_training_t2.sql.
-- Requires the existing T2 fictional fixtures and pg_temp helpers. Never run on QA or production.
-- This is an independent counterexample; no change to the original evidence or published data.
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
-- A: explicit stop before any series, with all selected item results not_done.
select public.start_guidance_training_execution('d4000000-0000-4000-8000-000000000001','home-a','16000000-0000-4000-8000-000000000001');
select public.save_guidance_training_checkpoint('16000000-0000-4000-8000-000000000001',0,'17000000-0000-4000-8000-000000000001',pg_temp.t2_payload('stopped','not_done'));
-- Retry must not duplicate the review source.
select public.save_guidance_training_checkpoint('16000000-0000-4000-8000-000000000001',0,'17000000-0000-4000-8000-000000000001',pg_temp.t2_payload('stopped','not_done'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=1 from public.guidance_training_attention_sources where execution_id='16000000-0000-4000-8000-000000000001' and review_reason='stopped' and item_id is null and revision=1),'T2 owner review: explicit unit stop survives all-not-done item results as one unit-level source');
-- B: a correction must not silently erase the unit-level stop source. Keep exact lineage.
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select public.correct_guidance_training_execution('16000000-0000-4000-8000-000000000001',1,'17000000-0000-4000-8000-000000000002','FIKCJA correction of unit stop',pg_temp.t2_payload('completed','not_done'));
select set_config('request.jwt.claims','{"sub":"a3000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.training_assert((select count(*)=1 from public.guidance_training_attention_sources where execution_id='16000000-0000-4000-8000-000000000001' and review_reason='corrected' and item_id is null and revision=2),'T2 owner review: correction preserves exact unit-level stop identity with new revision');
-- The ordinary completed/not_done case remains quiet (existing T2 test); do not change it.
reset role;
select 'T2_OWNER_STOP_COUNTERTEST_PASS';
