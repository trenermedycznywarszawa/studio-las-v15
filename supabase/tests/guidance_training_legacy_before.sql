-- TEST B fixtures are created BEFORE T1 on the existing local rollback lab.
reset role;
create function pg_temp.freeze_id(label text) returns uuid language sql immutable as $$ select md5('training-freeze-legacy:'||label)::uuid $$;
insert into auth.users(id,email) values (pg_temp.freeze_id('owner-auth'),'freeze-legacy-owner@example.invalid');
insert into public.profiles(id,auth_user_id,role) values (pg_temp.freeze_id('owner'),pg_temp.freeze_id('owner-auth'),'trainer');
do $$ declare channel text; release text; plan uuid; rev integer; begin
 foreach channel in array array['app','paper','hybrid'] loop
  insert into auth.users(id,email) values (pg_temp.freeze_id(channel||'-auth'),'freeze-legacy-'||channel||'@example.invalid');
  insert into public.profiles(id,auth_user_id,role) values (pg_temp.freeze_id(channel||'-profile'),pg_temp.freeze_id(channel||'-auth'),'client');
  insert into public.clients(id,owner_trainer_id,name) values (pg_temp.freeze_id(channel||'-client'),pg_temp.freeze_id('owner'),'Fictional legacy '||channel);
  insert into public.client_users(client_id,user_id,status) values (pg_temp.freeze_id(channel||'-client'),pg_temp.freeze_id(channel||'-profile'),'active');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',pg_temp.freeze_id('owner-auth'),'role','authenticated','aal','aal2')::text,true);
  execute 'set local role authenticated';
  perform public.save_pwd_workflow(pg_temp.freeze_id(channel||'-client'),current_date,'Fictional goal','Meaning','Boundaries','Fictional interpretation','continue_guidance','Review guidance','[]'::jsonb);
  foreach release in array array['archived','active','draft','approved'] loop
   plan:=pg_temp.freeze_id(channel||'-'||release);
   insert into public.home_plans(id,client_id,title,focus,guidance_channel,status) values (plan,pg_temp.freeze_id(channel||'-client'),'Fictional legacy '||release,'Fictional purpose',channel,'draft');
   insert into public.home_plan_items(id,home_plan_id,client_id,name,dosage,stop_criteria) values (pg_temp.freeze_id(channel||'-'||release||'-item'),plan,pg_temp.freeze_id(channel||'-client'),'Fictional action','Fictional agreed dose','Agreed boundary');
   if release<>'draft' then
    select content_revision into rev from public.home_plans where id=plan;
    perform public.approve_home_plan_guidance(plan,rev);
   end if;
   if release in ('archived','active') then
    perform public.publish_home_plan_guidance(plan);
    if release='archived' and channel<>'app' then perform public.confirm_home_plan_paper_retirement(plan); end if;
   end if;
  end loop;
  execute 'reset role';
  insert into public.guidance_events(id,client_id,home_plan_item_id,event_date,kind,payload)
   values (pg_temp.freeze_id(channel||'-history'),pg_temp.freeze_id(channel||'-client'),pg_temp.freeze_id(channel||'-archived-item'),current_date-1,'trainer_marker','{"note":"Fictional earlier execution kept as source history"}');
 end loop;
end $$;
create temporary table freeze_legacy_before as
 select 'plan' as kind,id,to_jsonb(p) as original from public.home_plans p where client_id in (pg_temp.freeze_id('app-client'),pg_temp.freeze_id('paper-client'),pg_temp.freeze_id('hybrid-client'))
 union all select 'item',id,to_jsonb(i) from public.home_plan_items i where client_id in (pg_temp.freeze_id('app-client'),pg_temp.freeze_id('paper-client'),pg_temp.freeze_id('hybrid-client'))
 union all select 'event',id,to_jsonb(e) from public.guidance_events e where client_id in (pg_temp.freeze_id('app-client'),pg_temp.freeze_id('paper-client'),pg_temp.freeze_id('hybrid-client'));
