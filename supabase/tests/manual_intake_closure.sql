-- Synthetic cases in a disposable local database.
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
do $$ begin
 assert public.manual_inquiry_capability()->>'enabled'='false';
 begin perform public.create_trainer_inquiry(gen_random_uuid(),'{}'); raise exception 'gate failed'; exception when sqlstate '55000' then null; end;
end $$;
reset role;
create or replace function private.manual_intake_ready() returns boolean language sql stable set search_path=pg_catalog as $$ select true $$;
set local role authenticated;
do $$
declare p jsonb:='{"name":"Fikcja","origin":"in_person","email":" Test@Example.Invalid ","reason":"Powrót do ruchu"}';
 k uuid:=gen_random_uuid(); ck uuid:=gen_random_uuid(); i uuid; c uuid; v jsonb;
begin
 assert not has_table_privilege('authenticated','public.inquiries','INSERT');
 assert not has_function_privilege('anon','public.create_trainer_inquiry(uuid,jsonb)','EXECUTE');
 i:=(public.create_trainer_inquiry(k,p)->>'inquiryId')::uuid;
 assert (public.create_trainer_inquiry(k,p||'{"email":"test@example.invalid"}')->>'inquiryId')::uuid=i;
 begin perform public.create_trainer_inquiry(k,p||'{"name":"Inny"}'); raise exception 'conflict expected'; exception when invalid_parameter_value then null; end;
 begin perform public.create_trainer_inquiry(gen_random_uuid(),p-'email'); raise exception 'contact required'; exception when invalid_parameter_value then null; end;
 begin perform public.create_trainer_inquiry(gen_random_uuid(),p||'{"phone":"abc"}'); raise exception 'phone invalid'; exception when invalid_parameter_value then null; end;
 assert (public.create_trainer_inquiry(gen_random_uuid(),p)->>'matchingContact')::boolean;
 perform public.create_trainer_inquiry(gen_random_uuid(),(p-'email')||'{"phone":"+48 000-000-111"}');
 perform public.save_inquiry_decision(i,'FOLLOW_UP','Cel',null,'Termin','Kontakt',null,'contact_message',now()+interval '1 day');
 begin perform public.convert_inquiry_to_pwd_client(i); raise exception 'follow up converted'; exception when invalid_parameter_value then null; end;
 perform public.save_inquiry_decision(i,'PWD','Cel',null,'Termin','Uzgodniono',null,'arrange_pwd',null);
 assert (select count(*)=0 from public.clients);
 perform public.correct_trainer_inquiry(i,1,ck,p||'{"reason":"Spacer"}','Sprostowanie słów');
 assert (public.correct_trainer_inquiry(i,1,ck,p||'{"reason":"Spacer"}','Sprostowanie słów')->>'alreadySaved')::boolean;
 assert (select manual_revision=2 and manual_source_history->0->'payload'->>'reason'='Powrót do ruchu' and privacy_notice_version is null from public.inquiries where id=i);
 begin perform public.convert_inquiry_to_pwd_client(i); raise exception 'stale evidence'; exception when invalid_parameter_value then null; end;
 perform public.save_inquiry_decision(i,'PWD','Spacer',null,'Termin','Uzgodniono ponownie',null,'arrange_pwd',null);
 c:=(public.convert_inquiry_to_pwd_client(i)->>'clientId')::uuid;
 assert (public.convert_inquiry_to_pwd_client(i)->>'clientId')::uuid=c;
 assert (select phone is null and email='test@example.invalid' and engagement_type='diagnostic_visit' from public.clients where id=c);
 perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
 begin perform public.create_trainer_inquiry(k,p); raise exception 'foreign owner retry'; exception when insufficient_privilege then null; end;
 assert not exists(select from public.inquiries where id=i);
 perform set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
 begin perform public.create_trainer_inquiry(gen_random_uuid(),p); raise exception 'aal1 accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare src text; begin
 assert (select count(*)=2 from auth.users);
 foreach src in array array['public_first_contact','staging_fixture'] loop
 begin
 insert into public.inquiries(owner_trainer_id,source_channel,source_version,form_version,source_request_key,submitted_name,preferred_contact_window,broad_goal,privacy_notice_version)
 select id,src,'fixture','fixture',gen_random_uuid()::text,'Fixture','16:00–18:00','Chcę najpierw porozmawiać','synthetic' from public.profiles limit 1;
 raise exception 'legacy missing phone accepted'; exception when check_violation then null; end;
 end loop;
end $$;
rollback;
