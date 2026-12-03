-- LOCAL CANDIDATE. Privacy/architecture approval is pending. No remote use.
begin;
alter table public.inquiries
 add column manual_contact_origin text,
 add column manual_recorded_by uuid references public.profiles(id) on delete restrict,
 add column manual_revision integer,
 add column manual_source_history jsonb,
 alter column submitted_phone drop not null,
 alter column preferred_contact_window drop not null,
 alter column privacy_notice_version drop not null,
 drop constraint inquiries_source_channel_check,
 drop constraint inquiries_contact_window_check,
 drop constraint inquiries_broad_goal_check;
alter table public.inquiries
 add constraint inquiries_source_channel_check check(source_channel in ('public_first_contact','staging_fixture','trainer_manual')),
 add constraint inquiries_source_contact_check check (
  (source_channel='trainer_manual' and (submitted_phone is not null or submitted_email is not null))
  or (source_channel in ('public_first_contact','staging_fixture') and submitted_phone is not null)),
 add constraint inquiries_contact_window_check check (
  (source_channel='trainer_manual' and (preferred_contact_window is null or length(btrim(preferred_contact_window)) between 1 and 280))
  or (source_channel<>'trainer_manual' and preferred_contact_window is not null and preferred_contact_window in ('16:00–18:00','18:00–20:00','20:00–22:00','Najpierw napisz SMS i ustalmy termin','Inny termin — ustalimy wiadomością'))),
 add constraint inquiries_broad_goal_check check (
  (source_channel='trainer_manual' and length(btrim(broad_goal)) between 1 and 280)
  or (source_channel<>'trainer_manual' and broad_goal in ('Swobodniejsze poruszanie się na co dzień','Powrót do aktywności lub sportu','Siła i kondycja po przerwie','Większa pewność w ruchu','Chcę najpierw porozmawiać'))),
 add constraint inquiries_manual_provenance_check check (
  (source_channel='trainer_manual' and manual_contact_origin is not null and manual_contact_origin in ('phone','referral','in_person')
   and manual_recorded_by is not null and manual_recorded_by=owner_trainer_id
   and manual_revision is not null and manual_revision>=1 and manual_source_history is not null
   and jsonb_typeof(manual_source_history)='array' and jsonb_array_length(manual_source_history)=manual_revision
   and privacy_notice_version is null and person_words is null)
  or (source_channel<>'trainer_manual' and manual_contact_origin is null and manual_recorded_by is null
   and manual_revision is null and manual_source_history is null and privacy_notice_version is not null)),
 add constraint inquiries_manual_phone_check check (source_channel<>'trainer_manual' or submitted_phone is null or submitted_phone ~ '^\+?[0-9]{5,32}$'),
 add constraint inquiries_manual_email_check check (source_channel<>'trainer_manual' or submitted_email is null or submitted_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');

-- No client flag/config can open this gate. A separately reviewed migration is
-- required after an approved privacy recording contract exists. Local tests
-- replace this function only inside their rolled-back transaction.
create function private.manual_intake_ready() returns boolean language sql stable security invoker set search_path=pg_catalog as $$ select false $$;
revoke all on function private.manual_intake_ready() from public,anon,authenticated;
create function private.manual_intake_actor() returns uuid language plpgsql stable security invoker set search_path=pg_catalog,public,private as $$
begin
 if auth.uid() is null or not private.is_trainer() or not private.trainer_mfa_satisfied() then raise exception 'owner trainer AAL2 required' using errcode='42501';end if;
 return private.current_profile_id();
end $$;
revoke all on function private.manual_intake_actor() from public,anon,authenticated;
create function public.manual_inquiry_capability() returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
begin
 perform private.manual_intake_actor();
 return jsonb_build_object('enabled',private.manual_intake_ready(),'reason',case when private.manual_intake_ready() then null else 'privacy_contract_pending' end);
end $$;
revoke all on function public.manual_inquiry_capability() from public,anon,authenticated;
grant execute on function public.manual_inquiry_capability() to authenticated;

create function private.manual_intake_payload(p jsonb) returns jsonb language plpgsql immutable security invoker set search_path=pg_catalog as $$
declare k text; v jsonb; n text; o text; ph text; em text; re text; ar text;
begin
 if jsonb_typeof(p) is distinct from 'object' then raise exception 'manual inquiry object required' using errcode='22023';end if;
 for k,v in select * from jsonb_each(p) loop
  if k not in ('name','origin','phone','email','reason','arrangement') or (jsonb_typeof(v) not in ('string','null')) then raise exception 'unexpected manual inquiry field' using errcode='22023';end if;
 end loop;
 n:=nullif(btrim(p->>'name'),'');o:=p->>'origin';ph:=nullif(regexp_replace(btrim(p->>'phone'),'[ ()-]','','g'),'');em:=nullif(lower(btrim(p->>'email')),'');re:=nullif(btrim(p->>'reason'),'');ar:=nullif(btrim(p->>'arrangement'),'');
 if n is null or n !~ '[^[:space:]]' or length(n)>120 or o is null or o not in ('phone','referral','in_person') or re is null or re !~ '[^[:space:]]' or length(re)>280
  or (ph is null and em is null) or (ph is not null and (length(ph)>32 or ph !~ '^\+?[0-9]{5,32}$'))
  or (em is not null and (length(em)>320 or em !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) or length(ar)>280 or ar !~ '[^[:space:]]'
 then raise exception 'invalid minimal manual inquiry' using errcode='22023';end if;
 return jsonb_build_object('name',n,'origin',o,'phone',ph,'email',em,'reason',re,'arrangement',ar);
end $$;
revoke all on function private.manual_intake_payload(jsonb) from public,anon,authenticated;

create function public.create_trainer_inquiry(p_request_id uuid,p_payload jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; v public.inquiries%rowtype; canonical jsonb; hint boolean;
begin
 actor:=private.manual_intake_actor();
 if not private.manual_intake_ready() then raise exception 'manual intake privacy contract pending' using errcode='55000';end if;
 if p_request_id is null then raise exception 'stable request id required' using errcode='22023';end if;
 canonical:=private.manual_intake_payload(p_payload);
 perform pg_advisory_xact_lock(hashtextextended('trainer_manual/'||p_request_id::text,0));
 select * into v from public.inquiries where source_channel='trainer_manual' and source_request_key=p_request_id::text for update;
 if found then
  if v.owner_trainer_id<>actor then raise exception 'request unavailable' using errcode='42501';end if;
  if v.manual_source_history->0->'payload' is distinct from canonical then raise exception 'request payload conflict' using errcode='22023';end if;
  return jsonb_build_object('inquiryId',v.id,'alreadySaved',true);
 end if;
 insert into public.inquiries(owner_trainer_id,source_channel,source_version,form_version,source_request_key,submitted_name,submitted_phone,submitted_email,preferred_contact_window,broad_goal,privacy_notice_version,manual_contact_origin,manual_recorded_by,manual_revision,manual_source_history)
 values(actor,'trainer_manual','trainer-manual-v1/1','trainer-manual-form-v1',p_request_id::text,canonical->>'name',canonical->>'phone',canonical->>'email',canonical->>'arrangement',canonical->>'reason',null,canonical->>'origin',actor,1,
 jsonb_build_array(jsonb_build_object('revision',1,'requestId',p_request_id,'payload',canonical,'recordedBy',actor,'recordedAt',transaction_timestamp()))) returning * into v;
 select exists(select 1 from public.inquiries i where i.owner_trainer_id=actor and i.id<>v.id and i.inquiry_status='open' and
  ((v.submitted_phone is not null and regexp_replace(i.submitted_phone,'[ ()-]','','g')=v.submitted_phone) or (v.submitted_email is not null and i.submitted_email=v.submitted_email)))
 or exists(select 1 from public.clients c where c.owner_trainer_id=actor and c.deleted_at is null and
  ((v.submitted_phone is not null and regexp_replace(c.phone,'[ ()-]','','g')=v.submitted_phone) or (v.submitted_email is not null and lower(c.email)=v.submitted_email))) into hint;
 return jsonb_build_object('inquiryId',v.id,'alreadySaved',false,'matchingContact',hint);
end $$;
revoke all on function public.create_trainer_inquiry(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.create_trainer_inquiry(uuid,jsonb) to authenticated;

create function public.correct_trainer_inquiry(p_inquiry_id uuid,p_expected_revision integer,p_request_id uuid,p_payload jsonb,p_reason text) returns jsonb language plpgsql security definer set search_path=pg_catalog,public,private as $$
declare actor uuid; v public.inquiries%rowtype; canonical jsonb; prior jsonb; reason text:=nullif(btrim(p_reason),'');
begin
 actor:=private.manual_intake_actor();
 if not private.manual_intake_ready() then raise exception 'manual intake privacy contract pending' using errcode='55000';end if;
 if p_request_id is null or reason is null or reason !~ '[^[:space:]]' or length(reason)>280 then raise exception 'correction request and reason required' using errcode='22023';end if;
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
 manual_revision=v.manual_revision+1,source_version='trainer-manual-v1/'||(v.manual_revision+1)::text,
 manual_source_history=v.manual_source_history||jsonb_build_array(jsonb_build_object('revision',v.manual_revision+1,'requestId',p_request_id,'payload',canonical,'reason',reason,'recordedBy',actor,'recordedAt',transaction_timestamp())) where id=v.id;
 return jsonb_build_object('inquiryId',v.id,'alreadySaved',false);
end $$;
revoke all on function public.correct_trainer_inquiry(uuid,integer,uuid,jsonb,text) from public,anon,authenticated;
grant execute on function public.correct_trainer_inquiry(uuid,integer,uuid,jsonb,text) to authenticated;

create or replace function public.convert_inquiry_to_pwd_client(p_inquiry_id uuid)
returns jsonb language plpgsql security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_inquiry public.inquiries%rowtype;
  v_decision public.inquiry_decisions%rowtype;
  v_actor_profile_id uuid;
  v_client_id uuid;
begin
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'trainer AAL2 required' using errcode = '42501';
  end if;
  if auth.uid() is null or not private.is_trainer() or not private.trainer_owns_inquiry(p_inquiry_id) then
    raise exception 'owner trainer access required' using errcode = '42501';
  end if;
  select * into v_inquiry from public.inquiries where id = p_inquiry_id for update;
  if v_inquiry.id is null then raise exception 'inquiry not found' using errcode = 'P0002'; end if;
  if v_inquiry.source_channel='trainer_manual' and not private.manual_intake_ready() then
    raise exception 'manual intake privacy contract pending' using errcode='55000';
  end if;
  if v_inquiry.inquiry_status = 'converted' then
    return jsonb_build_object('clientId', v_inquiry.converted_client_id,
      'inquiryId', v_inquiry.id, 'alreadyConverted', true);
  end if;
  if v_inquiry.inquiry_status <> 'open' or v_inquiry.contact_status <> 'completed' then
    raise exception 'open completed inquiry required for conversion' using errcode = '22023';
  end if;
  select * into v_decision from public.inquiry_decisions
  where inquiry_id = p_inquiry_id and decision_status = 'active' for update;
  if v_decision.id is null or v_decision.decision <> 'PWD'
     or v_decision.next_action_type <> 'arrange_pwd' then
    raise exception 'active agreed PWD decision required for conversion' using errcode = '22023';
  end if;
  if v_decision.evidence_source_version <> v_inquiry.source_version
     or v_decision.evidence_form_version <> v_inquiry.form_version then
    raise exception 'decision evidence version is stale' using errcode = '22023';
  end if;
  v_actor_profile_id := private.current_profile_id();
  insert into public.clients (
    owner_trainer_id, name, email, phone, contact, package, engagement_type, stage, status
  ) values (
    v_actor_profile_id, btrim(v_inquiry.submitted_name),
    nullif(lower(btrim(coalesce(v_inquiry.submitted_email, ''))), ''),
    nullif(btrim(coalesce(v_inquiry.submitted_phone,'')),''), null, null, 'diagnostic_visit', 1, 'active'
  ) returning id into v_client_id;
  update public.inquiries
  set inquiry_status = 'converted', next_action_type = null, next_action_at = null,
      converted_client_id = v_client_id, converted_at = now(),
      converted_by_profile_id = v_actor_profile_id, closed_at = null, closed_by_profile_id = null
  where id = p_inquiry_id;
  return jsonb_build_object('clientId', v_client_id, 'inquiryId', p_inquiry_id,
    'alreadyConverted', false);
end;
$$;


commit;
