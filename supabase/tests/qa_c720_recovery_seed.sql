-- Administrative fixture preparation ONLY, not an application/RLS acceptance.
-- Narrow variant of qa_http_boundary_seed.sql for the existing c720 runners.
-- Execute ONLY in chhwfanicscwmfbdcutt / studio-las-acceptance-20261201-r2.
-- No DDL, Auth writes, membership insertion, health history, deletion or RLS changes.
begin;
do $qa$
declare trainer uuid; protected_before jsonb;
begin
 if current_user <> 'postgres'
  or (select count(*) from supabase_migrations.schema_migrations where name='qa_repo_012_through_01b') <> 1
  or (select count(*) from auth.users) <> 4
  or (select count(*) from public.profiles) <> 4
  or (select count(*) from public.clients) <> 1
  or (select count(*) from public.client_users) <> 1
  or (select count(*) from public.clients where id='233ffac3-fc15-4d6c-b070-afee42b20cc7' and name='QA zaproszenie · dane fikcyjne' and status='active') <> 1
  or (select count(*) from public.client_users where client_id='233ffac3-fc15-4d6c-b070-afee42b20cc7' and status='active') <> 1
  or exists(select 1 from public.questionnaire_templates where active)
  or exists(select 1 from public.questionnaire_assignments)
  or exists(select 1 from auth.users where lower(coalesce(email,'')) not in ('attention.trainer@example.test','qa.client@example.test','qa.foreign@example.test') and id<>'97869c82-cfff-4753-8ac9-184767ec9559')
 then raise exception 'BLOCKED: exact QA fixture baseline differs'; end if;
 select p.id into strict trainer from public.profiles p join auth.users u on u.id=p.auth_user_id
  where lower(u.email)='attention.trainer@example.test' and p.role='trainer';
 if trainer <> '2825dffc-1a53-462a-b5dc-9d29e93e2fbe'
  or (select count(*) from auth.mfa_factors f join auth.users u on u.id=f.user_id where lower(u.email)='attention.trainer@example.test' and f.status='verified' and f.factor_type='totp') <> 1
  or exists(select 1 from public.client_users cu join public.profiles p on p.id=cu.user_id join auth.users u on u.id=p.auth_user_id where lower(u.email)='qa.client@example.test' and cu.status='active')
 then raise exception 'BLOCKED: synthetic trainer/MFA/client binding mismatch'; end if;
 select to_jsonb(c) into strict protected_before from public.clients c where id='233ffac3-fc15-4d6c-b070-afee42b20cc7';
 insert into public.clients(id,owner_trainer_id,name,email,goal,working_hypothesis,status,stage)
 values('c7200000-0000-4000-8000-000000000001',trainer,'Osoba testowa · dane fikcyjne','qa.client@example.test',
  'Fikcyjny cel ruchowy regresji QA','Wyłącznie fixture istniejącej regresji utraty odpowiedzi; nie jest to ocena człowieka','active',1);
 if (select to_jsonb(c) from public.clients c where id='233ffac3-fc15-4d6c-b070-afee42b20cc7') is distinct from protected_before
  or (select count(*) from public.clients) <> 2
  or (select count(*) from public.client_users) <> 1
 then raise exception 'FAIL: seed changed protected card or membership'; end if;
end $qa$;
commit;
