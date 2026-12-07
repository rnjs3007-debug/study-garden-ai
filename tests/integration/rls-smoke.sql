-- Development-only RLS smoke test. All fixtures are rolled back.
-- Simulates DB request claims; does NOT validate Auth-issued JWTs or HTTP/login.
begin;
select set_config('test.student_a',gen_random_uuid()::text,true);
select set_config('test.student_b',gen_random_uuid()::text,true);
insert into auth.users(id,aud,role) values
(current_setting('test.student_a')::uuid,'authenticated','authenticated'),
(current_setting('test.student_b')::uuid,'authenticated','authenticated');
do $$ begin
 if (select count(*) from public.account_access where user_id in
 (current_setting('test.student_a')::uuid,current_setting('test.student_b')::uuid)
 and role='student' and account_status='active') <> 2 then
 raise exception 'FAIL provisioning'; end if;
end $$;
insert into public.study_plans(student_id,subject,title,target_date,minutes)
values(current_setting('test.student_b')::uuid,'수학','RLS fixture B',current_date,20);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.student_a'),true);
select set_config('request.jwt.claims',json_build_object('sub',current_setting('test.student_a'),'role','authenticated')::text,true);
do $$ declare n integer; begin
 if current_user <> 'authenticated' then raise exception 'FAIL test role'; end if;
 if exists(select 1 from public.study_plans) then raise exception 'FAIL cross read'; end if;
 insert into public.study_plans(subject,title,target_date,minutes) values('수학','RLS fixture A',current_date,40);
 if (select count(*) from public.study_plans) <> 1 then raise exception 'FAIL own read'; end if;
 update public.study_plans set completed=true where student_id=current_setting('test.student_b')::uuid;
 get diagnostics n=row_count;
 if n<>0 then raise exception 'FAIL cross update'; end if;
 update public.study_plans set completed=true where student_id=auth.uid();
 get diagnostics n=row_count;
 if n<>1 then raise exception 'FAIL own update'; end if;
 begin
 update public.study_plans set student_id=current_setting('test.student_b')::uuid where student_id=auth.uid();
 raise exception 'FAIL owner mutation';
 exception when insufficient_privilege then null; end;
 begin
 update public.account_access set role='admin' where user_id=auth.uid();
 raise exception 'FAIL privilege escalation';
 exception when insufficient_privilege then null; end;
 begin
 delete from public.study_plans where student_id=auth.uid();
 raise exception 'FAIL physical delete';
 exception when insufficient_privilege then null; end;
 begin
 insert into public.study_plans(subject,title,target_date,minutes) values('수학','invalid',current_date,0);
 raise exception 'FAIL invalid minutes';
 exception when check_violation then null; end;
 update public.study_plans set archived_at=now() where student_id=auth.uid();
 get diagnostics n=row_count;
 if n<>1 then raise exception 'FAIL archive'; end if;
end $$;
reset role;
update public.account_access set account_status='suspended' where user_id=current_setting('test.student_a')::uuid;
set local role authenticated;
-- Same claims as before suspension, no simulated re-login.
do $$ declare n integer; begin
 if exists(select 1 from public.study_plans) then raise exception 'FAIL suspended read'; end if;
 update public.study_plans set title='tampered' where student_id=auth.uid();
 get diagnostics n=row_count;
 if n<>0 then raise exception 'FAIL suspended update'; end if;
 begin
 insert into public.study_plans(subject,title,target_date,minutes) values('수학','blocked',current_date,10);
 raise exception 'FAIL suspended insert';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.study_plans where student_id=current_setting('test.student_b')::uuid and completed=false and title='RLS fixture B') then raise exception 'FAIL B data changed'; end if;
 if not exists(select 1 from public.study_plans where student_id=current_setting('test.student_a')::uuid and title='RLS fixture A') then raise exception 'FAIL A data changed'; end if;
end $$;
set local role anon;
do $$ begin
 begin
 perform id from public.study_plans;
 raise exception 'FAIL anonymous read';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'PASS: DB role simulation; fixtures rolled back; real Auth/JWT/E2E not tested' as result;
