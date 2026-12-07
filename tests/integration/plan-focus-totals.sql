begin;
select set_config('test.focus_owner',gen_random_uuid()::text,true);
select set_config('test.focus_other',gen_random_uuid()::text,true);
select set_config('test.focus_plan',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('test.focus_owner')::uuid),(current_setting('test.focus_other')::uuid);
insert into public.study_plans(id,student_id,subject,title,target_date,minutes)
values(current_setting('test.focus_plan')::uuid,current_setting('test.focus_owner')::uuid,'기타','synthetic aggregation',current_date,30);
insert into public.focus_sessions(id,student_id,plan_id,status,elapsed_seconds,ended_at)
select gen_random_uuid(),current_setting('test.focus_owner')::uuid,current_setting('test.focus_plan')::uuid,'ended',60,now() from generate_series(1,1005);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.focus_owner'),true);
do $$ begin
 if (select elapsed_seconds from public.plan_focus_totals(array[current_setting('test.focus_plan')::uuid])) is distinct from 60300 then raise exception 'FAIL aggregate truncation'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.focus_other'),true);
do $$ begin
 if exists(select 1 from public.plan_focus_totals(array[current_setting('test.focus_plan')::uuid])) then raise exception 'FAIL cross owner aggregate'; end if;
end $$;
reset role;
update public.account_access set account_status='suspended' where user_id=current_setting('test.focus_owner')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.focus_owner'),true);
do $$ begin
 if exists(select 1 from public.plan_focus_totals(array[current_setting('test.focus_plan')::uuid])) then raise exception 'FAIL suspended aggregate'; end if;
end $$;
reset role;
select 'PASS aggregation beyond 1000 rows, owner and suspended isolation' as result;
rollback;
