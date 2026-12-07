-- Synthetic SQL role/claims simulation for 202611130001. Not real Auth/JWT. Always rollback.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('f6000000-0000-4000-8000-00000000000a','sp-a@example.invalid',now()),
 ('f6000000-0000-4000-8000-00000000000b','sp-b@example.invalid',now()),
 ('f6000000-0000-4000-8000-00000000000c','sp-teacher@example.invalid',now());
update public.account_access set role='teacher' where user_id='f6000000-0000-4000-8000-00000000000c';
insert into public.study_plans(id,student_id,subject,title,target_date,minutes) values
 ('f6000000-0000-4000-8000-0000000000a1','f6000000-0000-4000-8000-00000000000a','수학','기존 계획',current_date,30);
insert into public.homework_links(teacher_id,student_id,teacher_label,student_label,status) values
 ('f6000000-0000-4000-8000-00000000000c','f6000000-0000-4000-8000-00000000000a','가상 교사','가상 학생 A','active');

set local role authenticated;
select set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-00000000000a',true);
do $$ begin
 -- Existing rows start empty; the owner can set, change, and clear it.
 if (select spent_minutes from public.study_plans where id='f6000000-0000-4000-8000-0000000000a1') is not null then raise exception 'FAIL default null'; end if;
 update public.study_plans set spent_minutes=45 where id='f6000000-0000-4000-8000-0000000000a1';
 if (select spent_minutes from public.study_plans where id='f6000000-0000-4000-8000-0000000000a1')<>45 then raise exception 'FAIL owner update'; end if;
 update public.study_plans set spent_minutes=null where id='f6000000-0000-4000-8000-0000000000a1';
 insert into public.study_plans(subject,title,target_date,spent_minutes) values('영어학원','단어 시험',current_date,20);
 begin update public.study_plans set spent_minutes=0 where id='f6000000-0000-4000-8000-0000000000a1'; raise exception 'FAIL zero' using errcode='XX000'; exception when check_violation then null; end;
 begin update public.study_plans set spent_minutes=1441 where id='f6000000-0000-4000-8000-0000000000a1'; raise exception 'FAIL 1441' using errcode='XX000'; exception when check_violation then null; end;
 update public.study_plans set spent_minutes=30 where id='f6000000-0000-4000-8000-0000000000a1';
 perform public.garden_command('start','f6000000-0000-4000-8000-0000000000e1','f6000000-0000-4000-8000-0000000000a1');
 perform public.garden_command('end','f6000000-0000-4000-8000-0000000000e1');
end $$;
select 'PASS owner sets, clears, and limits spent_minutes; garden still links' as result;

select set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-00000000000b',true);
update public.study_plans set spent_minutes=999 where id='f6000000-0000-4000-8000-0000000000a1';
select set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-00000000000c',true);
update public.study_plans set spent_minutes=999 where id='f6000000-0000-4000-8000-0000000000a1';
do $$ begin
 -- Teacher overview must stay timer-only: the 30 typed minutes never appear.
 if (select focus_seconds_today from public.teacher_today_overview())>=1800 then raise exception 'FAIL typed minutes leaked to teacher'; end if;
end $$;
reset role;
do $$ begin if (select spent_minutes from public.study_plans where id='f6000000-0000-4000-8000-0000000000a1')<>30 then raise exception 'FAIL other user changed spent_minutes'; end if; end $$;
select 'PASS other student/teacher cannot change it; teacher overview excludes typed minutes' as result;
do $$ begin
 if not has_column_privilege('authenticated','public.study_plans','spent_minutes','UPDATE') then raise exception 'FAIL grant'; end if;
 if has_column_privilege('anon','public.study_plans','spent_minutes','UPDATE') then raise exception 'FAIL anon grant'; end if;
end $$;
select 'PASS column grants' as result;
rollback;
