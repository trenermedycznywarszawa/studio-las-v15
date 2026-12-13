-- LOCAL CANDIDATE ONLY. No legal approval, retention decision or activation.
-- Existing rows/history stay intact; no backfilled or fabricated notice receipt.
begin;
alter table public.inquiries add column manual_privacy_record jsonb;
alter table public.inquiries drop constraint inquiries_manual_provenance_check;
alter table public.inquiries add constraint inquiries_manual_provenance_check check (
 (source_channel='trainer_manual' and manual_contact_origin in ('phone','referral','in_person')
  and manual_contact_origin is not null and manual_recorded_by=owner_trainer_id
  and manual_recorded_by is not null and manual_revision>=1 and manual_revision is not null
  and jsonb_typeof(manual_source_history)='array' and manual_source_history is not null
  and jsonb_array_length(manual_source_history)=manual_revision and person_words is null
  and ((form_version='trainer-manual-form-v1' and privacy_notice_version is null and manual_privacy_record is null)
   or (form_version='trainer-manual-form-v2-candidate' and privacy_notice_version='manual-intake-notice-v2-DRAFT'
    and privacy_notice_version is not null and manual_privacy_record is not null
    and jsonb_typeof(manual_privacy_record)='object'
    and manual_privacy_record->>'noticeVersion' is not null
    and manual_privacy_record->>'noticeVersion'=privacy_notice_version
    and manual_privacy_record->>'noticeSha256' is not null
    and manual_privacy_record->>'noticeSha256' ~ '^[0-9a-f]{64}$')))
 or (source_channel<>'trainer_manual' and manual_contact_origin is null and manual_recorded_by is null
  and manual_revision is null and manual_source_history is null and privacy_notice_version is not null
  and manual_privacy_record is null));

create function private.manual_intake_privacy_contract() returns jsonb language sql immutable
set search_path=pg_catalog,public as $$
 select jsonb_build_object('version','manual-intake-notice-v2-DRAFT','status','DRAFT_NOT_APPROVED',
 'text',v.text,'sha256',encode(sha256(convert_to(v.text,'UTF8')),'hex'),
 'scope','contact_and_arranging_conversation_only',
 'legalApprovalRequired',true)
 from (values ('PROJEKT DO PRZEGLĄDU. Zapis pierwszego kontaktu obejmuje sposób zwracania się do osoby, uzgodniony kanał kontaktu, ogólny cel rozmowy i źródło zgłoszenia. Nie zapisuj tu danych zdrowotnych, historii chorób ani danych innych osób. Osoba musi otrzymać zatwierdzoną informację przed zapisem. Projekt nie ustala podstaw prawnych, okresów retencji ani treści zatwierdzonej klauzuli.')) v(text)
$$;
revoke all on function private.manual_intake_privacy_contract() from public,anon,authenticated;

create or replace function public.manual_inquiry_capability() returns jsonb language plpgsql stable security definer
set search_path=pg_catalog,public,private as $$
begin
 perform private.manual_intake_actor();
 return jsonb_build_object('enabled',false,'reason','privacy_contract_pending',
  'privacyContract',private.manual_intake_privacy_contract());
end $$;

-- Input contract is executable for review while both write gates remain closed.
create or replace function private.manual_intake_payload(p jsonb) returns jsonb language plpgsql stable
security invoker set search_path=pg_catalog,public,private as $$
declare k text; v jsonb; n text; o text; ph text; em text; re text; ar text;
 notice jsonb; contract jsonb:=private.manual_intake_privacy_contract(); delivered timestamptz;
begin
 if jsonb_typeof(p) is distinct from 'object' then raise exception 'manual inquiry object required' using errcode='22023';end if;
 for k,v in select * from jsonb_each(p) loop
  if k not in ('name','origin','phone','email','reason','arrangement','privacy') then
   raise exception 'unexpected manual inquiry field' using errcode='22023'; end if;
  if k<>'privacy' and jsonb_typeof(v) not in ('string','null') then
   raise exception 'invalid manual inquiry field type' using errcode='22023'; end if;
 end loop;
 n:=nullif(btrim(p->>'name'),'');o:=p->>'origin';
 ph:=nullif(regexp_replace(btrim(p->>'phone'),'[ ()-]','','g'),'');em:=nullif(lower(btrim(p->>'email')),'');
 re:=coalesce(nullif(p->>'reason',''),'conversation');ar:=coalesce(nullif(p->>'arrangement',''),'agree_later');
 if n is null or length(n)>120 or o is null or o not in ('phone','referral','in_person')
  or re not in ('everyday_movement','return_to_activity','strength_after_break','movement_confidence','conversation')
  or ar not in ('phone','email','agree_later')
  or (ph is null and em is null) or (ph is not null and (length(ph)>32 or ph !~ '^\+?[0-9]{5,32}$'))
  or (em is not null and (length(em)>320 or em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
 then raise exception 'invalid minimal manual inquiry' using errcode='22023';end if;
 notice:=p->'privacy';
 if jsonb_typeof(notice) is distinct from 'object' then raise exception 'notice delivery record required' using errcode='22023'; end if;
 for k,v in select * from jsonb_each(notice) loop
  if k not in ('noticeVersion','noticeSha256','deliveredVia','deliveredAt','scopeAcknowledged') then
   raise exception 'unexpected notice record field' using errcode='22023'; end if;
 end loop;
 if notice->>'noticeVersion' is distinct from contract->>'version'
  or notice->>'noticeSha256' is distinct from contract->>'sha256'
  or notice->>'deliveredVia' is null or notice->>'deliveredVia' not in ('read_aloud','email_link','paper','shown_screen')
  or notice->'scopeAcknowledged' is distinct from 'true'::jsonb
  or jsonb_typeof(notice->'deliveredAt') is distinct from 'string'
 then raise exception 'version-bound notice and scope acknowledgement required' using errcode='22023';end if;
 begin delivered:=(notice->>'deliveredAt')::timestamptz;
 exception when others then raise exception 'invalid delivery time' using errcode='22023';end;
 if delivered is null or not isfinite(delivered) or delivered>clock_timestamp() then
  raise exception 'notice delivery must precede recording' using errcode='22023';end if;
 return jsonb_build_object('name',n,'origin',o,'phone',ph,'email',em,'reason',re,'arrangement',ar,
  'privacy',jsonb_build_object('noticeVersion',contract->>'version','noticeSha256',contract->>'sha256',
   'deliveredVia',notice->>'deliveredVia','deliveredAt',to_char(delivered at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
   'scopeAcknowledged',true));
end $$;
revoke all on function private.manual_intake_payload(jsonb) from public,anon,authenticated;
create or replace function public.create_trainer_inquiry(p_request_id uuid,p_payload jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; v public.inquiries%rowtype; canonical jsonb; hint boolean;
begin
 actor:=private.manual_intake_actor();
 if not private.manual_intake_ready() or (private.manual_intake_privacy_contract()->>'status') is distinct from 'APPROVED' then raise exception 'manual intake privacy contract pending' using errcode='55000';end if;
 if p_request_id is null then raise exception 'stable request id required' using errcode='22023';end if;
 canonical:=private.manual_intake_payload(p_payload);
 perform pg_advisory_xact_lock(hashtextextended('trainer_manual/'||p_request_id::text,0));
 select * into v from public.inquiries where source_channel='trainer_manual' and source_request_key=p_request_id::text for update;
 if found then
  if v.owner_trainer_id<>actor then raise exception 'request unavailable' using errcode='42501';end if;
  if v.manual_source_history->0->'payload' is distinct from canonical then raise exception 'request payload conflict' using errcode='22023';end if;
  return jsonb_build_object('inquiryId',v.id,'alreadySaved',true);
 end if;
 insert into public.inquiries(owner_trainer_id,source_channel,source_version,form_version,source_request_key,submitted_name,submitted_phone,submitted_email,preferred_contact_window,broad_goal,privacy_notice_version,manual_contact_origin,manual_recorded_by,manual_revision,manual_source_history,manual_privacy_record)
 values(actor,'trainer_manual','trainer-manual-v2/1','trainer-manual-form-v2-candidate',p_request_id::text,canonical->>'name',canonical->>'phone',canonical->>'email',canonical->>'arrangement',canonical->>'reason',canonical->'privacy'->>'noticeVersion',canonical->>'origin',actor,1,
 jsonb_build_array(jsonb_build_object('revision',1,'requestId',p_request_id,'payload',canonical,'recordedBy',actor,'recordedAt',transaction_timestamp())),canonical->'privacy') returning * into v;
 select exists(select 1 from public.inquiries i where i.owner_trainer_id=actor and i.id<>v.id and i.inquiry_status='open' and
  ((v.submitted_phone is not null and regexp_replace(i.submitted_phone,'[ ()-]','','g')=v.submitted_phone) or (v.submitted_email is not null and i.submitted_email=v.submitted_email)))
 or exists(select 1 from public.clients c where c.owner_trainer_id=actor and c.deleted_at is null and
  ((v.submitted_phone is not null and regexp_replace(c.phone,'[ ()-]','','g')=v.submitted_phone) or (v.submitted_email is not null and lower(c.email)=v.submitted_email))) into hint;
 return jsonb_build_object('inquiryId',v.id,'alreadySaved',false,'matchingContact',hint);
end $$;
revoke all on function public.create_trainer_inquiry(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.create_trainer_inquiry(uuid,jsonb) to authenticated;

create or replace function public.correct_trainer_inquiry(p_inquiry_id uuid,p_expected_revision integer,p_request_id uuid,p_payload jsonb,p_reason text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; v public.inquiries%rowtype; canonical jsonb; prior jsonb; reason text:=nullif(btrim(p_reason),'');
begin
 actor:=private.manual_intake_actor();
 if not private.manual_intake_ready() or (private.manual_intake_privacy_contract()->>'status') is distinct from 'APPROVED' then raise exception 'manual intake privacy contract pending' using errcode='55000';end if;
 if p_request_id is null or reason is null or reason not in ('contact_correction','source_correction','scope_minimization','notice_record_correction') then raise exception 'correction request and reason required' using errcode='22023';end if;
 canonical:=private.manual_intake_payload(p_payload);
 select * into v from public.inquiries where id=p_inquiry_id and owner_trainer_id=actor and source_channel='trainer_manual' for update;
 if not found then raise exception 'inquiry unavailable' using errcode='42501';end if;
 select e into prior from jsonb_array_elements(v.manual_source_history) e where e->>'requestId'=p_request_id::text;
 if prior is not null then
  if prior->'payload' is distinct from canonical or prior->>'reason' is distinct from reason then raise exception 'request payload conflict' using errcode='22023';end if;
  return jsonb_build_object('inquiryId',v.id,'alreadySaved',true);
 end if;
 if v.inquiry_status<>'open' or p_expected_revision is distinct from v.manual_revision then raise exception 'source revision conflict or immutable inquiry' using errcode='40001';end if;
 update public.inquiries set submitted_name=canonical->>'name',submitted_phone=canonical->>'phone',submitted_email=canonical->>'email',preferred_contact_window=canonical->>'arrangement',broad_goal=canonical->>'reason',manual_contact_origin=canonical->>'origin',
 privacy_notice_version=canonical->'privacy'->>'noticeVersion',manual_privacy_record=canonical->'privacy',form_version='trainer-manual-form-v2-candidate',manual_revision=v.manual_revision+1,source_version='trainer-manual-v2/'||(v.manual_revision+1)::text,
 manual_source_history=v.manual_source_history||jsonb_build_array(jsonb_build_object('revision',v.manual_revision+1,'requestId',p_request_id,'payload',canonical,'reason',reason,'recordedBy',actor,'recordedAt',transaction_timestamp())) where id=v.id;
 return jsonb_build_object('inquiryId',v.id,'alreadySaved',false);
end $$;
revoke all on function public.correct_trainer_inquiry(uuid,integer,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.correct_trainer_inquiry(uuid,integer,uuid,jsonb,text) to authenticated;


-- Capability and all mutations remain blocked even if a future operator changes
-- only one gate. Activation requires a separate legal/product/technical decision.
do $$ begin
 if private.manual_intake_ready() then raise exception 'manual Intake gate must remain closed'; end if;
end $$;
commit;
