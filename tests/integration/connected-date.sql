-- 연결한 날(changed_at) 규칙 검사. Synthetic SQL role/claims simulation, not actual Auth signup. Always rollback.
--  1) 이미 활성인 연결의 이메일을 다시 등록해도 연결한 날·이름이 바뀌지 않는다.
--  2) 대기 연결이 활성으로 바뀔 때는 연결한 날이 기록된다.
--  3) 해제 후 다시 연결하면 새 연결 행이 생기고 연결한 날은 새 연결 시점이다. 해제 기간·이전 날짜는 볼 수 없다.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('f7000000-0000-4000-8000-000000000001','cd-student@example.invalid',now()),
 ('f7000000-0000-4000-8000-000000000002','cd-pending@example.invalid',now()),
 ('f7000000-0000-4000-8000-000000000003','cd-teacher@example.invalid',now());
update public.account_access set role='teacher' where user_id='f7000000-0000-4000-8000-000000000003';
create temp table cd_days as select (now() at time zone 'Asia/Seoul')::date as d0;
grant select on cd_days to authenticated;

-- 1) 처음 등록 → 활성 연결. 연결 시각을 5일 전 정오(한국 시간)로 옮겨 '예전에 연결한' 상태를 만든다.
set local role authenticated;
select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000003',true);
do $$ begin
 if public.homework_register_email('cd-student@example.invalid','처음 학생','처음 교사')<>'linked' then raise exception 'first registration not linked'; end if;
end $$;
reset role;
update public.homework_links set changed_at=((select d0 from cd_days)-5)::timestamp at time zone 'Asia/Seoul' + interval '12 hours'
 where student_id='f7000000-0000-4000-8000-000000000001';
select set_config('test.cd_link1',(select id::text from public.homework_links where student_id='f7000000-0000-4000-8000-000000000001'),true);
select set_config('test.cd_old',(select changed_at::text from public.homework_links where student_id='f7000000-0000-4000-8000-000000000001'),true);

set local role authenticated;
select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000003',true);
do $$ declare v public.homework_links; d date:=(select d0 from cd_days); r record; begin
 if public.homework_register_email('  CD-STUDENT@example.invalid ','새 이름','새 교사')<>'linked' then raise exception 're-registration not linked'; end if;
 if public.homework_register_email('cd-student@example.invalid','또 새 이름','또 새 교사')<>'linked' then raise exception 'second re-registration not linked'; end if;
 select * into v from public.homework_links where student_id='f7000000-0000-4000-8000-000000000001' and status='active';
 if v.id::text<>current_setting('test.cd_link1') then raise exception 're-registration created another link'; end if;
 if v.changed_at<>current_setting('test.cd_old')::timestamptz then raise exception 're-registration moved the connection date'; end if;
 if v.student_label<>'처음 학생' or v.teacher_label<>'처음 교사' then raise exception 're-registration overwrote active labels'; end if;
 if (select count(*) from public.homework_links where student_id='f7000000-0000-4000-8000-000000000001')<>1 then raise exception 'duplicate link rows'; end if;
 select * into r from public.teacher_day_overview(d-3) where link_id=v.id;
 if r.connected_on<>d-5 or not r.visible or r.focus_seconds is null then raise exception 'older dates hidden after re-registration'; end if;
 select * into r from public.teacher_day_overview(d-6) where link_id=v.id;
 if r.visible or r.focus_seconds is not null then raise exception 'date before connection visible'; end if;
end $$;
select 'PASS re-registering an active student keeps the connection date and labels' as result;

-- 2) 대기 연결이 이메일 등록으로 활성이 되면 연결 시각이 지금으로 기록된다.
reset role;
insert into public.homework_links(teacher_id,student_id,teacher_label,student_label,status,created_at,changed_at)
values('f7000000-0000-4000-8000-000000000003','f7000000-0000-4000-8000-000000000002','대기 교사','대기 학생','pending',now()-interval '20 days',now()-interval '20 days');
set local role authenticated;
select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000003',true);
do $$ declare v public.homework_links; begin
 if public.homework_register_email('cd-pending@example.invalid','활성 학생','활성 교사')<>'linked' then raise exception 'pending registration not linked'; end if;
 select * into v from public.homework_links where student_id='f7000000-0000-4000-8000-000000000002';
 if v.status<>'active' or v.changed_at<>now() or v.student_label<>'활성 학생' then raise exception 'pending link not activated with a new connection date'; end if;
end $$;
select 'PASS a pending link records the connection date when it becomes active' as result;

-- 3) 해제 후 다시 연결: 해제 기간을 만들기 위해 해제 시각을 2일 전으로 옮긴 뒤 다시 등록한다.
do $$ begin perform public.homework_link_action(current_setting('test.cd_link1')::uuid,'revoke'); end $$;
do $$ begin
 if exists(select 1 from public.teacher_day_overview((select d0 from cd_days)-3) where link_id=current_setting('test.cd_link1')::uuid) then raise exception 'revoked link still visible'; end if;
end $$;
reset role;
update public.homework_links set changed_at=now()-interval '2 days' where id=current_setting('test.cd_link1')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000003',true);
do $$ declare v public.homework_links; old public.homework_links; d date:=(select d0 from cd_days); r record; begin
 if public.homework_register_email('cd-student@example.invalid','다시 학생','다시 교사')<>'linked' then raise exception 'reconnect not linked'; end if;
 select * into old from public.homework_links where id=current_setting('test.cd_link1')::uuid;
 if old.status<>'revoked' then raise exception 'revoked link was revived'; end if;
 select * into v from public.homework_links where student_id='f7000000-0000-4000-8000-000000000001' and status='active';
 if v.id=old.id then raise exception 'reconnect reused the revoked link'; end if;
 if v.changed_at<>now() or v.student_label<>'다시 학생' then raise exception 'reconnect did not start a new connection date'; end if;
 select * into r from public.teacher_day_overview(d) where link_id=v.id;
 if r.connected_on<>d or not r.visible then raise exception 'today hidden after reconnect'; end if;
 select * into r from public.teacher_day_overview(d-1) where link_id=v.id;
 if r.visible or r.focus_seconds is not null or r.homework is not null then raise exception 'revoked period visible after reconnect'; end if;
 select * into r from public.teacher_day_overview(d-3) where link_id=v.id;
 if r.visible or r.focus_seconds is not null then raise exception 'old connection period visible after reconnect'; end if;
 if exists(select 1 from public.teacher_day_overview(d-3) where link_id=old.id) then raise exception 'old link rows returned'; end if;
 -- 다시 연결된 뒤 재등록해도 새 연결 날짜는 그대로다.
 if public.homework_register_email('cd-student@example.invalid','또 학생','또 교사')<>'linked' then raise exception 're-registration after reconnect not linked'; end if;
 if (select changed_at from public.homework_links where id=v.id)<>v.changed_at then raise exception 're-registration after reconnect moved the date'; end if;
end $$;
select 'PASS reconnecting after revoke starts a new connection date and hides the gap' as result;
rollback;
