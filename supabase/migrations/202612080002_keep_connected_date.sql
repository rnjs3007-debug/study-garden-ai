-- 2026-12-08 사용자 결정: '연결한 날'(활성 연결의 changed_at) 규칙
--  - 이미 활성(active)인 연결의 학생 이메일을 선생님이 다시 등록해도 연결한 날을 바꾸지 않는다.
--    (이전에는 재등록 때 changed_at을 지금 시각으로 덮어써, 선생님 날짜별 기록의 조회 시작일이 늦춰졌다)
--  - 대기(pending) 연결이 활성으로 바뀔 때만 changed_at을 기록한다.
--  - 해제(revoked)된 연결은 다시 살아나지 않고 새 연결 행이 만들어지므로, 다시 연결하면 연결한 날은 새 연결 시점이다.
--    해제 기간과 그 이전 기록은 새 연결에서 볼 수 없다(teacher_day_overview가 연결한 날 이전 값을 주지 않음).
-- 테이블 구조는 바꾸지 않는다. 이메일 연결 함수만 교체한다(권한 설정은 create or replace로 그대로 유지).
begin;
create or replace function private.attach_homework_email(p_student uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v_email text; r public.homework_email_registrations; v_link uuid;
begin
 select lower(btrim(u.email)) into v_email from auth.users u join public.account_access a on a.user_id=u.id
 where u.id=p_student and u.email_confirmed_at is not null and a.role='student' and a.account_status='active';
 if v_email is null then return; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_email,724));
 for r in select * from public.homework_email_registrations
   where email=v_email and status='waiting' and expires_at>statement_timestamp() order by id for update
 loop
   if not private.homework_role(r.teacher_id,'teacher') or r.teacher_id=p_student then continue; end if;
   select id into v_link from public.homework_links where teacher_id=r.teacher_id and student_id=p_student and status in ('active','pending') for update;
   if v_link is null then
     insert into public.homework_links(teacher_id,student_id,teacher_label,student_label,status)
     values(r.teacher_id,p_student,r.teacher_label,r.student_label,'active') returning id into v_link;
   else
     -- 대기 연결만 활성으로 바꾸며 이름·연결 시각을 기록한다. 이미 활성인 연결은 그대로 둔다.
     update public.homework_links set status='active',teacher_label=r.teacher_label,student_label=r.student_label,changed_at=now()
     where id=v_link and status='pending';
   end if;
   update public.homework_email_registrations set status='linked',link_id=v_link where id=r.id;
 end loop;
end; $$;
revoke all on function private.attach_homework_email(uuid) from public,anon,authenticated,supabase_auth_admin;
commit;
