-- Synthetic SQL role/claims simulation for 202612080001_teacher_day. Not real Auth/JWT. Always rollback.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('f6000000-0000-4000-8000-00000000000a','td-a@example.invalid',now()),
 ('f6000000-0000-4000-8000-00000000000b','td-b@example.invalid',now()),
 ('f6000000-0000-4000-8000-00000000000c','td-teacher@example.invalid',now()),
 ('f6000000-0000-4000-8000-00000000000d','td-other-teacher@example.invalid',now()),
 ('f6000000-0000-4000-8000-00000000000e','td-suspended@example.invalid',now());
update public.account_access set role='teacher' where user_id in ('f6000000-0000-4000-8000-00000000000c','f6000000-0000-4000-8000-00000000000d');
update public.account_access set account_status='suspended' where user_id='f6000000-0000-4000-8000-00000000000e';
-- Seoul "today" (d0) and helpers: connected two days ago at 12:00 KST.
create temp table td_days as select (now() at time zone 'Asia/Seoul')::date as d0;
grant select on td_days to authenticated;
insert into public.homework_links(id,teacher_id,student_id,teacher_label,student_label,status,created_at,changed_at)
select 'f6000000-0000-4000-8000-0000000000a1','f6000000-0000-4000-8000-00000000000c','f6000000-0000-4000-8000-00000000000a','가상 교사','가상 학생 A','active',
  ((d0-5)::timestamp + time '09:00') at time zone 'Asia/Seoul', ((d0-2)::timestamp + time '12:00') at time zone 'Asia/Seoul' from td_days;
-- Pending link C->B and active link C->suspended must not be returned.
insert into public.homework_links(teacher_id,student_id,teacher_label,student_label,status) values
 ('f6000000-0000-4000-8000-00000000000c','f6000000-0000-4000-8000-00000000000b','가상 교사','가상 학생 B','pending'),
 ('f6000000-0000-4000-8000-00000000000c','f6000000-0000-4000-8000-00000000000e','가상 교사','정지 학생','active');
-- Sessions for A (KST wall-clock): d-3 23:00 (before connection), d-2 23:50 (600s),
-- d-1 00:30 (3600s), d-1 23:59 (20000s capped at 14400 by check -> 14400), d0 paused 120s.
insert into public.focus_sessions(id,student_id,status,elapsed_seconds,started_at,ended_at)
select gen_random_uuid(),'f6000000-0000-4000-8000-00000000000a','ended',s.sec,(s.day::timestamp + s.tm) at time zone 'Asia/Seoul',(s.day::timestamp + s.tm) at time zone 'Asia/Seoul' + make_interval(secs => s.sec)
from td_days, lateral (values (d0-3, time '23:00', 5400), (d0-2, time '23:50', 600), (d0-1, time '00:30', 3600), (d0-1, time '23:59', 14400)) as s(day,tm,sec);
insert into public.focus_sessions(id,student_id,status,elapsed_seconds,started_at)
select gen_random_uuid(),'f6000000-0000-4000-8000-00000000000a','paused',120,(d0::timestamp + time '00:00:01') at time zone 'Asia/Seoul' from td_days;
-- Personal notebook item must never surface; homework: two due d-1 (one done), one archived, one due d-3.
insert into public.study_plans(student_id,subject,title,target_date) select 'f6000000-0000-4000-8000-00000000000a','비밀 과목','개인 알림장 비밀 제목',d0-1 from td_days;
insert into public.homework_assignments(link_id,title,detail,due_date,completed_at,archived_at,created_at)
select 'f6000000-0000-4000-8000-0000000000a1',x.title,'',x.due,x.done,x.arch,now()+make_interval(secs=>x.ord) from td_days,
 lateral (values (1,'숙제1',d0-1,now(),null::timestamptz),(2,'숙제2',d0-1,null,null),(3,'보관숙제',d0-1,now(),now()),(4,'연결 전 숙제',d0-3,now(),null)) as x(ord,title,due,done,arch);

set local role authenticated;
-- Teacher C: allowed. Run under several DB time zones; results must be identical (Asia/Seoul boundary).
select set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-00000000000c',true);
do $$ declare d0 date := (select td_days.d0 from td_days); r record; tz text; begin
 foreach tz in array array['UTC','Asia/Seoul','America/Los_Angeles','Pacific/Kiritimati'] loop
  perform set_config('timezone', tz, true);
  if (select count(*) from public.teacher_day_overview(d0-1)) <> 1 then raise exception 'FAIL only active link with active student (%)', tz; end if;
  select * into r from public.teacher_day_overview(d0-1);
  if r.connected_on <> d0-2 or not r.visible or r.focus_seconds <> 18000 or r.homework_due <> 2 or r.homework_done <> 1 then
    raise exception 'FAIL d-1 values (%): % % % % %', tz, r.connected_on, r.visible, r.focus_seconds, r.homework_due, r.homework_done; end if;
  if jsonb_array_length(r.homework) <> 2 or r.homework->0->>'title' <> '숙제1' or (r.homework->0->>'done')::boolean is not true
     or r.homework->1->>'title' <> '숙제2' or (r.homework->1->>'done')::boolean is not false or r.homework::text like '%보관숙제%' then raise exception 'FAIL homework list (%): %', tz, r.homework; end if;
  if exists(select 1 from jsonb_array_elements(r.homework) e where (select count(*) from jsonb_object_keys(e)) <> 3) then raise exception 'FAIL homework list has extra fields'; end if;
  select * into r from public.teacher_day_overview(d0-2);
  if r.homework <> '[]'::jsonb then raise exception 'FAIL empty day list'; end if;
  if not r.visible or r.focus_seconds <> 600 or r.homework_due <> 0 then raise exception 'FAIL connection day (%)', tz; end if;
  select * into r from public.teacher_day_overview(d0-3);
  if r.visible or r.focus_seconds is not null or r.homework_due is not null or r.homework_done is not null or r.homework is not null then raise exception 'FAIL before connection hidden (%)', tz; end if;
  select * into r from public.teacher_day_overview(d0);
  if r.focus_seconds <> 120 then raise exception 'FAIL today paused total (%)', tz; end if;
 end loop;
 begin perform public.teacher_day_overview(d0+1); raise exception 'FAIL future date' using errcode='XX000'; exception when invalid_parameter_value then null; end;
 begin perform public.teacher_day_overview(null); raise exception 'FAIL null date' using errcode='XX000'; exception when invalid_parameter_value then null; end;
 -- No personal notebook text in any returned column.
 if exists(select 1 from public.teacher_day_overview(d0-1) o where o::text like '%비밀%') then raise exception 'FAIL personal notebook leaked'; end if;
end $$;
-- Other teacher D: no rows. Student A and anonymous: denied.
select set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-00000000000d',true);
do $$ begin if exists(select 1 from public.teacher_day_overview((now() at time zone 'Asia/Seoul')::date)) then raise exception 'FAIL other teacher sees rows'; end if; end $$;
select set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-00000000000a',true);
do $$ begin perform public.teacher_day_overview((now() at time zone 'Asia/Seoul')::date); raise exception 'FAIL student allowed' using errcode='XX000'; exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub','',true);
do $$ begin perform public.teacher_day_overview((now() at time zone 'Asia/Seoul')::date); raise exception 'FAIL no-session allowed' using errcode='XX000'; exception when insufficient_privilege then null; end $$;
reset role;
set local role anon;
do $$ begin perform public.teacher_day_overview(current_date); raise exception 'FAIL anon execute' using errcode='XX000'; exception when insufficient_privilege then null; end $$;
reset role;
-- Revoked link: teacher C no longer sees A.
update public.homework_links set status='revoked', changed_at=now() where id='f6000000-0000-4000-8000-0000000000a1';
set local role authenticated;
select set_config('request.jwt.claim.sub','f6000000-0000-4000-8000-00000000000c',true);
do $$ begin if exists(select 1 from public.teacher_day_overview((now() at time zone 'Asia/Seoul')::date - 1)) then raise exception 'FAIL revoked link visible'; end if; end $$;
reset role;
-- Definer hardening.
do $$ begin
 if not exists(select 1 from pg_proc where proname='teacher_day_overview' and prosecdef and proconfig @> array['search_path=""']) then raise exception 'FAIL definer/search_path'; end if;
 if has_function_privilege('anon','public.teacher_day_overview(date)','EXECUTE') or has_function_privilege('public','public.teacher_day_overview(date)','EXECUTE') then raise exception 'FAIL anon/public execute'; end if;
end $$;
select 'PASS teacher day overview: active link only, connection-date floor, Seoul boundary, own homework counts, no notebook, denials' as result;
rollback;
