-- Synthetic fixtures only. Roll back all changes. SQL role simulation, not Auth-issued JWT proof.
begin;
select set_config('test.garden_a',gen_random_uuid()::text,true);
select set_config('test.garden_b',gen_random_uuid()::text,true);
select set_config('test.garden_session',gen_random_uuid()::text,true);
select set_config('test.garden_plan',gen_random_uuid()::text,true);
insert into auth.users(id,aud,role) values(current_setting('test.garden_a')::uuid,'authenticated','authenticated'),(current_setting('test.garden_b')::uuid,'authenticated','authenticated');
insert into public.study_plans(id,student_id,subject,title,target_date,minutes) values(current_setting('test.garden_plan')::uuid,current_setting('test.garden_b')::uuid,'수학','가상 정원 테스트',current_date,30);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.garden_a'),true);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('test.garden_a'),'role','authenticated')::text,true);
do $$ declare r jsonb; begin
 r:=public.garden_command('status');
 if (r->>'sharing')::boolean then raise exception 'FAIL default private'; end if;
 begin
  perform public.garden_command('start',current_setting('test.garden_session')::uuid,current_setting('test.garden_plan')::uuid);
  raise exception 'FAIL cross plan';
 exception when insufficient_privilege then null; end;
 perform public.garden_command('start',current_setting('test.garden_session')::uuid);
 perform public.garden_command('start',current_setting('test.garden_session')::uuid);
 if (select count(*) from public.focus_sessions)<>1 then raise exception 'FAIL duplicate start'; end if;
 r:=public.garden_command('pause',current_setting('test.garden_session')::uuid);
 if r->'session'->>'status'<>'paused' then raise exception 'FAIL pause'; end if;
 r:=public.garden_command('resume',current_setting('test.garden_session')::uuid);
 if r->'session'->>'status'<>'running' then raise exception 'FAIL resume'; end if;
 r:=public.garden_command('presence',null,null,true);
 if not (r->>'sharing')::boolean or (r->>'presentCount')::int<1 then raise exception 'FAIL opt in'; end if;
 r:=public.garden_command('presence',null,null,false);
 if (r->>'sharing')::boolean then raise exception 'FAIL opt out'; end if;
 begin
  update public.focus_sessions set elapsed_seconds=9999;
  raise exception 'FAIL direct time forging';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.focus_sessions set running_since=clock_timestamp()-interval '5 hours' where id=current_setting('test.garden_session')::uuid;
set local role authenticated;
do $$ declare r jsonb; begin
 r:=public.garden_command('pause',current_setting('test.garden_session')::uuid);
 if (r->'session'->>'elapsed_seconds')::int<>14400 or r->'session'->>'status'<>'paused' then raise exception 'FAIL elapsed cap/pause'; end if;
 perform public.garden_command('end',current_setting('test.garden_session')::uuid);
 r:=public.garden_command('end',current_setting('test.garden_session')::uuid);
 if (r->>'totalSeconds')::int<>14400 or r->'session'<>'null'::jsonb then raise exception 'FAIL duplicate end'; end if;
 perform public.garden_command('start',current_setting('test.garden_session')::uuid);
 if (select count(*) from public.focus_sessions)<>1 then raise exception 'FAIL stale start'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.garden_b'),true);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('test.garden_b'),'role','authenticated')::text,true);
do $$ begin
 if exists(select 1 from public.focus_sessions) then raise exception 'FAIL cross session read'; end if;
 begin
  perform public.garden_command('end',current_setting('test.garden_session')::uuid);
  raise exception 'FAIL cross session mutation';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.account_access set account_status='suspended' where user_id=current_setting('test.garden_b')::uuid;
set local role authenticated;
do $$ begin
 begin perform public.garden_command('status'); raise exception 'FAIL suspended RPC'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.garden_command(text,uuid,uuid,boolean)','execute') then raise exception 'FAIL anonymous RPC'; end if;
 if has_table_privilege('authenticated','private.garden_presence','select') then raise exception 'FAIL presence identity exposure'; end if;
end $$;
select 'passed_garden_role_simulation_and_rollback' as result;
rollback;
