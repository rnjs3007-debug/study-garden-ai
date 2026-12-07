-- Synthetic SQL role/claims simulation for 202611120001/002. Not real Auth/JWT. Always rollback.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('f5000000-0000-4000-8000-00000000000a','nb-a@example.invalid',now()),
 ('f5000000-0000-4000-8000-00000000000b','nb-b@example.invalid',now()),
 ('f5000000-0000-4000-8000-00000000000c','nb-teacher@example.invalid',now()),
 ('f5000000-0000-4000-8000-00000000000d','nb-other-teacher@example.invalid',now());
update public.account_access set role='teacher' where user_id in ('f5000000-0000-4000-8000-00000000000c','f5000000-0000-4000-8000-00000000000d');
-- Legacy-shaped plan (fixed subject, minutes) and an active link teacher C -> student A only.
insert into public.study_plans(id,student_id,subject,title,target_date,minutes) values
 ('f5000000-0000-4000-8000-0000000000a1','f5000000-0000-4000-8000-00000000000a','수학','기존 계획',current_date,30);
insert into public.homework_links(teacher_id,student_id,teacher_label,student_label,status) values
 ('f5000000-0000-4000-8000-00000000000c','f5000000-0000-4000-8000-00000000000a','가상 교사','가상 학생 A','active');
-- Yesterday's 2h session must not count for today.
insert into public.focus_sessions(id,student_id,status,elapsed_seconds,started_at,ended_at) values
 (gen_random_uuid(),'f5000000-0000-4000-8000-00000000000a','ended',7200,now()-interval '2 days',now()-interval '2 days');

set local role authenticated;
select set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-00000000000a',true);
do $$ declare p uuid; begin
 -- Free-text academy subject and optional minutes.
 insert into public.study_plans(subject,title,target_date) values('○○수학학원','쎈 B 45~52쪽',current_date) returning id into p;
 if (select minutes from public.study_plans where id=p) is not null then raise exception 'FAIL optional minutes'; end if;
 begin insert into public.study_plans(subject,title,target_date) values('','빈 과목',current_date); raise exception 'FAIL empty subject' using errcode='XX000'; exception when check_violation then null; end;
 begin insert into public.study_plans(subject,title,target_date) values(repeat('가',31),'긴 과목',current_date); raise exception 'FAIL long subject' using errcode='XX000'; exception when check_violation then null; end;
 begin insert into public.study_plans(subject,title,target_date,minutes) values('영어','0분',current_date,0); raise exception 'FAIL zero minutes' using errcode='XX000'; exception when check_violation then null; end;
 if (select count(*) from public.study_plans)<>2 then raise exception 'FAIL own visibility'; end if;
 -- Garden can still select a no-minutes academy item, and totals still work.
 perform public.garden_command('start','f5000000-0000-4000-8000-0000000000e1',p);
 perform public.garden_command('end','f5000000-0000-4000-8000-0000000000e1');
 if not exists(select 1 from public.plan_focus_totals(array[p])) then raise exception 'FAIL plan totals link'; end if;
 -- Teacher overview is not available to students.
 begin perform public.teacher_today_overview(); raise exception 'FAIL student overview' using errcode='XX000'; exception when insufficient_privilege then null; end;
 perform public.student_touch_seen();
 -- Students cannot read or forge the seen table directly.
 begin perform 1 from private.student_last_seen; raise exception 'FAIL seen table readable' using errcode='XX000'; exception when insufficient_privilege then null; end;
 perform public.garden_command('start','f5000000-0000-4000-8000-0000000000e2');
end $$;
select 'PASS student notebook rules, garden link, seen touch' as result;

select set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-00000000000b',true);
do $$ begin
 if (select count(*) from public.study_plans)<>0 then raise exception 'FAIL B sees A plans'; end if;
 begin update public.study_plans set completed=true where id='f5000000-0000-4000-8000-0000000000a1'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin if (select completed from public.study_plans where id='f5000000-0000-4000-8000-0000000000a1') then raise exception 'FAIL B changed A plan'; end if; end $$;
set local role authenticated;
select 'PASS student B isolation' as result;

-- Asia/Seoul day boundary: sessions/visits 1 minute after Seoul midnight count, 1 minute before do not,
-- regardless of the database session time zone.
reset role;
select set_config('test.seoul_midnight',(((now() at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul')::text,true);
insert into public.focus_sessions(id,student_id,status,elapsed_seconds,started_at,ended_at) values
 (gen_random_uuid(),'f5000000-0000-4000-8000-00000000000a','ended',600,current_setting('test.seoul_midnight')::timestamptz+interval '1 minute',current_setting('test.seoul_midnight')::timestamptz+interval '11 minutes'),
 (gen_random_uuid(),'f5000000-0000-4000-8000-00000000000a','ended',900,current_setting('test.seoul_midnight')::timestamptz-interval '1 minute',current_setting('test.seoul_midnight')::timestamptz+interval '14 minutes');
update private.student_last_seen set seen_at=current_setting('test.seoul_midnight')::timestamptz-interval '1 minute' where student_id='f5000000-0000-4000-8000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-00000000000c',true);
do $$ declare r record; z text; begin
 -- 오늘 합계 = 자정 1분 뒤 세션 600초 + 방금 시작/종료한 e1·진행 중 e2(수 초). 자정 1분 전 900초는 제외.
 foreach z in array array['UTC','America/Los_Angeles','Asia/Seoul','Pacific/Kiritimati'] loop
  perform set_config('timezone',z,true);
  select * into r from public.teacher_today_overview();
  if r.seen_today_at is not null then raise exception 'FAIL visit before Seoul midnight counted as today (tz %)',z; end if;
  if r.focus_seconds_today>=900 or r.focus_seconds_today<600 then raise exception 'FAIL Seoul day boundary focus % (tz %)',r.focus_seconds_today,z; end if;
 end loop;
end $$;
reset role;
update private.student_last_seen set seen_at=current_setting('test.seoul_midnight')::timestamptz+interval '1 minute' where student_id='f5000000-0000-4000-8000-00000000000a';
set local role authenticated;
select set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-00000000000c',true);
do $$ declare r record; begin
 perform set_config('timezone','UTC',true);
 select * into r from public.teacher_today_overview();
 if r.seen_today_at is null then raise exception 'FAIL visit after Seoul midnight not counted'; end if;
end $$;
select 'PASS Asia/Seoul day boundary for focus and visits in UTC/LA/Seoul/Kiritimati sessions' as result;

do $$ declare r record; n int; begin
 select count(*) into n from public.teacher_today_overview(); if n<>1 then raise exception 'FAIL linked teacher row count %',n; end if;
 select * into r from public.teacher_today_overview();
 if r.student_label<>'가상 학생 A' or r.seen_today_at is null or not r.studying then raise exception 'FAIL linked teacher fields'; end if;
 if r.focus_seconds_today>=7200 then raise exception 'FAIL yesterday counted'; end if;
 -- Teacher still cannot read plans or focus sessions directly.
 if (select count(*) from public.study_plans)<>0 then raise exception 'FAIL teacher reads plans'; end if;
 if (select count(*) from public.focus_sessions)<>0 then raise exception 'FAIL teacher reads sessions'; end if;
 begin perform 1 from private.student_last_seen; raise exception 'FAIL teacher reads seen table' using errcode='XX000'; exception when insufficient_privilege then null; end;
end $$;
select 'PASS linked teacher sees today only, no plan contents' as result;

select set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-00000000000d',true);
do $$ begin
 if (select count(*) from public.teacher_today_overview())<>0 then raise exception 'FAIL unlinked teacher sees student'; end if;
end $$;
select 'PASS unlinked teacher sees nothing' as result;

reset role;
update public.homework_links set status='revoked' where teacher_id='f5000000-0000-4000-8000-00000000000c';
set local role authenticated;
select set_config('request.jwt.claim.sub','f5000000-0000-4000-8000-00000000000c',true);
do $$ begin
 if (select count(*) from public.teacher_today_overview())<>0 then raise exception 'FAIL revoked link still visible'; end if;
end $$;
select 'PASS revoked link hidden' as result;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 begin perform public.teacher_today_overview(); raise exception 'FAIL anonymous overview' using errcode='XX000'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ declare f text; begin
 foreach f in array array['public.teacher_today_overview()','public.student_touch_seen()'] loop
  if has_function_privilege('anon',f,'execute') then raise exception 'FAIL anon can execute %',f; end if;
  if not has_function_privilege('authenticated',f,'execute') then raise exception 'FAIL authenticated cannot execute %',f; end if;
  if exists(select 1 from pg_proc p, aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid=f::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'FAIL PUBLIC can execute %',f; end if;
  if not (select prosecdef from pg_proc where oid=f::regprocedure) then raise exception 'FAIL not security definer %',f; end if;
  if (select proconfig from pg_proc where oid=f::regprocedure) is distinct from array['search_path=""'] then raise exception 'FAIL search_path not pinned % %',f,(select proconfig from pg_proc where oid=f::regprocedure); end if;
 end loop;
 if has_table_privilege('authenticated','private.student_last_seen','select') or has_table_privilege('anon','private.student_last_seen','select') then raise exception 'FAIL seen table readable'; end if;
end $$;
select 'PASS definer functions: search_path pinned, PUBLIC/anon revoked, authenticated only' as result;
rollback;
