-- Synthetic role/claims simulation, not live Auth JWT. Always ROLLBACK.
begin;
insert into auth.users(id,email) values
 ('f2000000-0000-4000-8000-000000000001','homework-student-a@example.invalid'),
 ('f2000000-0000-4000-8000-000000000002','homework-student-b@example.invalid'),
 ('f2000000-0000-4000-8000-000000000003','homework-teacher-a@example.invalid'),
 ('f2000000-0000-4000-8000-000000000004','homework-teacher-b@example.invalid'),
 ('f2000000-0000-4000-8000-000000000005','homework-admin@example.invalid');
update public.account_access set role='teacher' where user_id in ('f2000000-0000-4000-8000-000000000003','f2000000-0000-4000-8000-000000000004');
update public.account_access set role='admin' where user_id='f2000000-0000-4000-8000-000000000005';
set local role authenticated;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000001',true);
select set_config('test.homework_code',public.homework_new_code(),true);
do $$ begin
 begin
 perform public.homework_request_link(current_setting('test.homework_code'),'forged teacher');
 raise exception 'student self elevation' using errcode='XX000';
 exception when insufficient_privilege then null; end;
 begin
 perform * from private.homework_connection_codes;
 raise exception 'code exposed' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000003',true);
select set_config('test.homework_link',public.homework_request_link(current_setting('test.homework_code'),'가상 선생님')::text,true);
do $$ begin
 begin
 perform public.homework_assign(current_setting('test.homework_link')::uuid,'before approval','',current_date);
 raise exception 'unapproved assignment' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000001',true);
select public.homework_link_action(current_setting('test.homework_link')::uuid,'approve','가상 학생');
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000003',true);
select set_config('test.homework_id',public.homework_assign(current_setting('test.homework_link')::uuid,'가상 수학 숙제','연습 문제',current_date)::text,true);
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000002',true);
do $$ begin
 if exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid) then raise exception 'other student read'; end if;
 begin
 perform public.homework_progress(current_setting('test.homework_id')::uuid,'complete');
 raise exception 'other student complete' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000004',true);
do $$ begin
 if exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid) then raise exception 'other teacher read'; end if;
 begin
 perform public.homework_review(current_setting('test.homework_id')::uuid,0,'forged');
 raise exception 'other teacher review' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000001',true);
select public.homework_progress(current_setting('test.homework_id')::uuid,'read');
select public.homework_progress(current_setting('test.homework_id')::uuid,'complete');
select public.homework_progress(current_setting('test.homework_id')::uuid,'complete');
do $$ begin
 if not exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid and progress_version=1 and acknowledged_at is not null and completed_at is not null and reviewed_at is null) then raise exception 'read/complete/idempotency mismatch'; end if;
 begin
 update public.homework_assignments set title='forged' where id=current_setting('test.homework_id')::uuid;
 raise exception 'student original write' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000003',true);
select public.homework_review(current_setting('test.homework_id')::uuid,1,'가상 피드백');
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000001',true);
select public.homework_progress(current_setting('test.homework_id')::uuid,'undo');
select public.homework_progress(current_setting('test.homework_id')::uuid,'complete');
do $$ begin
 if not exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid and progress_version=3 and reviewed_version=1 and feedback='가상 피드백') then raise exception 'review version or history lost'; end if;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin
 perform public.homework_review(current_setting('test.homework_id')::uuid,1,'stale');
 raise exception 'stale review accepted' using errcode='XX000';
 exception when sqlstate 'P0001' then if sqlerrm<>'progress changed' then raise; end if; end;
end $$;
-- Quota boundary and deterministic same-date pagination, sequential not a concurrency test.
reset role;
insert into public.homework_assignments(link_id,title,detail,due_date)
select current_setting('test.homework_link')::uuid,'quota fixture '||n,'',current_date from generate_series(1,199) n;
insert into public.homework_links(teacher_id,student_id,teacher_label,status)
select 'f2000000-0000-4000-8000-000000000003','f2000000-0000-4000-8000-000000000002','quota fixture','rejected' from generate_series(1,29);
set local role authenticated;
do $$ declare first_page uuid[]; second_page uuid[]; begin
 select array_agg(id) into first_page from (select id from public.homework_assignments where link_id=current_setting('test.homework_link')::uuid order by due_date desc,id desc limit 30) q;
 select array_agg(id) into second_page from (select id from public.homework_assignments where link_id=current_setting('test.homework_link')::uuid order by due_date desc,id desc offset 30 limit 30) q;
 if cardinality(first_page)<>30 or cardinality(second_page)<>30 or first_page && second_page then raise exception 'unstable pagination'; end if;
 begin
 perform public.homework_assign(current_setting('test.homework_link')::uuid,'over quota','',current_date);
 raise exception 'assignment quota bypass' using errcode='XX000';
 exception when sqlstate 'P0001' then if sqlerrm<>'assignment limit' then raise; end if; end;
 begin
 perform public.homework_request_link(repeat('a',64),'over quota');
 raise exception 'request quota bypass' using errcode='XX000';
 exception when sqlstate 'P0001' then if sqlerrm<>'request limit' then raise; end if; end;
end $$;
reset role;
update public.account_access set account_status='suspended' where user_id='f2000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$ begin
 if exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid) then raise exception 'suspended teacher read'; end if;
 begin
 perform public.homework_review(current_setting('test.homework_id')::uuid,3,'suspended');
 raise exception 'suspended review' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.account_access set account_status='active' where user_id='f2000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000001',true);
select public.homework_link_action(current_setting('test.homework_link')::uuid,'revoke');
do $$ begin
 if not exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid) then raise exception 'student history missing'; end if;
 begin
 perform public.homework_progress(current_setting('test.homework_id')::uuid,'undo');
 raise exception 'revoked student mutation' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000003',true);
do $$ begin
 if exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid) then raise exception 'revoked teacher read'; end if;
 begin
 perform public.homework_review(current_setting('test.homework_id')::uuid,3,'revoked');
 raise exception 'revoked teacher review' using errcode='XX000';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','f2000000-0000-4000-8000-000000000005',true);
do $$ begin
 if exists(select 1 from public.homework_assignments where id=current_setting('test.homework_id')::uuid) then raise exception 'admin learning data exposed'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from private.homework_audit where link_id=current_setting('test.homework_link')::uuid and event='review') then raise exception 'review audit missing'; end if;
 if has_function_privilege('anon','public.homework_assign(uuid,text,text,date)','EXECUTE') then raise exception 'anonymous rpc'; end if;
end $$;
rollback;
select 'passed_homework_role_simulation_rollback' as result;
