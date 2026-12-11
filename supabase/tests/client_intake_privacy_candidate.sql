-- Synthetic only; no manual gate override; transaction always rolls back.
begin;
create function pg_temp.assert_true(v boolean, m text) returns void language plpgsql as $$
begin if v is not true then raise exception 'FAIL: %',m;end if;end $$;
create function pg_temp.expect_state(q text,s text) returns void language plpgsql as $$
declare got text;begin begin execute q;exception when others then got:=sqlstate;end;
if got is distinct from s then raise exception 'expected %, got %',s,coalesce(got,'success');end if;end $$;

select pg_temp.assert_true(not private.manual_intake_ready(),'manual gate stays closed');
select pg_temp.assert_true(private.manual_intake_privacy_contract()->>'status'='DRAFT_NOT_APPROVED','legal draft remains draft');
create temp table test_input as select jsonb_build_object('name','Syntetyczny Kontakt','origin','phone',
 'email','contact@example.test','reason','conversation','privacy',
 jsonb_build_object('noticeVersion',c->>'version','noticeSha256',c->>'sha256',
 'deliveredVia','shown_screen','deliveredAt','2026-12-01T10:00:00Z','scopeAcknowledged',true)) payload
 from (select private.manual_intake_privacy_contract() c) c;
select pg_temp.assert_true(private.manual_intake_payload(payload)->>'arrangement'='agree_later','no required free text') from test_input;
select pg_temp.assert_true(private.manual_intake_payload(payload)->'privacy'->>'noticeSha256'=private.manual_intake_privacy_contract()->>'sha256','exact notice hash') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',payload-'privacy'),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',jsonb_set(payload,'{privacy,noticeSha256}','"invalid"')),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',jsonb_set(payload,'{privacy,scopeAcknowledged}','false')),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',jsonb_set(payload,'{privacy,deliveredAt}','"2099-12-01T10:00:00Z"')),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',payload||'{"health":"excluded"}'::jsonb),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',payload||'{"reason":"unbounded health story"}'::jsonb),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',payload||'{"arrangement":"third party details"}'::jsonb),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',payload||'{"phone":null,"email":null}'::jsonb),'22023') from test_input;
select pg_temp.expect_state(format('select private.manual_intake_payload(%L::jsonb)',payload||'{"name":42}'::jsonb),'22023') from test_input;

insert into auth.users(id,email) values ('a3800000-0000-4000-8000-000000000001','trainer@example.test');
insert into public.profiles(id,auth_user_id,role,display_name) values ('b3800000-0000-4000-8000-000000000001','a3800000-0000-4000-8000-000000000001','trainer','Synthetic trainer');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a3800000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select pg_temp.assert_true(public.manual_inquiry_capability()->'enabled'='false'::jsonb,'capability closed');
select pg_temp.assert_true(public.manual_inquiry_capability()->'privacyContract'->>'status'='DRAFT_NOT_APPROVED','draft visible before data collection');
select pg_temp.expect_state($q$select public.create_trainer_inquiry('d3800000-0000-4000-8000-000000000001','{}')$q$,'55000');
select pg_temp.expect_state($q$select public.correct_trainer_inquiry('c3800000-0000-4000-8000-000000000001',1,'d3800000-0000-4000-8000-000000000002','{}','contact_correction')$q$,'55000');
select pg_temp.expect_state($q$select private.manual_intake_payload('{}')$q$,'42501');
reset role;
select pg_temp.assert_true(not exists(select 1 from inquiries),'no manual rows created');
-- Historical v1 remains representable without inventing a delivery receipt.
insert into public.inquiries(owner_trainer_id,source_channel,source_version,form_version,source_request_key,
 submitted_name,submitted_email,broad_goal,manual_contact_origin,manual_recorded_by,manual_revision,manual_source_history)
 values('b3800000-0000-4000-8000-000000000001','trainer_manual','trainer-manual-v1/1','trainer-manual-form-v1',
 'synthetic-legacy-380','Synthetic legacy','legacy@example.test','Historical reason','phone',
 'b3800000-0000-4000-8000-000000000001',1,'[{"revision":1,"payload":{"reason":"Historical reason"}}]');
select pg_temp.assert_true(privacy_notice_version is null and manual_privacy_record is null
 and manual_source_history->0->'payload'->>'reason'='Historical reason','legacy history unchanged; no fabricated receipt')
 from public.inquiries where source_request_key='synthetic-legacy-380';
-- Missing JSON keys must fail the row CHECK, not pass as SQL NULL.
select pg_temp.expect_state($q$insert into public.inquiries(owner_trainer_id,source_channel,source_version,form_version,source_request_key,
 submitted_name,submitted_email,broad_goal,privacy_notice_version,manual_contact_origin,manual_recorded_by,manual_revision,manual_source_history,manual_privacy_record)
 values('b3800000-0000-4000-8000-000000000001','trainer_manual','trainer-manual-v2/1','trainer-manual-form-v2-candidate',
 'synthetic-bad-v2-380','Synthetic invalid','invalid@example.test','conversation','manual-intake-notice-v2-DRAFT','phone',
 'b3800000-0000-4000-8000-000000000001',1,'[{"revision":1}]','{}')$q$,'23514');
select pg_temp.assert_true(not exists(select 1 from questionnaire_templates where template_key='pre_pwd_first_visit' and active),'PWD3.3 stays inactive');
rollback;
