-- 2026-11-12 사용자 승인 공개 범위: 연결된(active) 선생님은 학생별로
--   (1) 오늘(한국 시간) 앱 접속 여부와 오늘의 마지막 접속 시각
--   (2) 오늘 시작한 정원 집중 시간 합계(타이머 기준)와 지금 공부 중인지
-- 만 볼 수 있다. 계획·숙제 내용, 완료율, 지난 날짜 기록, 세션 목록은 반환하지 않는다.
-- 화면을 켜둔 시간은 추적하지 않는다. 접속 기록은 학생이 앱 화면을 열 때 서버가 남기며
-- 5분 안의 반복 요청은 갱신하지 않는다. 마지막 접속 시각 1개만 보관한다(이력 없음).
begin;
create table private.student_last_seen (
  student_id uuid primary key references public.account_access(user_id) on delete restrict,
  seen_at timestamptz not null
);
alter table private.student_last_seen enable row level security;
revoke all on private.student_last_seen from public, anon, authenticated;

create function public.student_touch_seen() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t timestamptz := clock_timestamp();
begin
  if uid is null or not private.homework_role(uid, 'student') then return; end if;
  insert into private.student_last_seen(student_id, seen_at) values (uid, t)
  on conflict (student_id) do update set seen_at = excluded.seen_at
  where private.student_last_seen.seen_at < t - interval '5 minutes';
end; $$;
revoke all on function public.student_touch_seen() from public, anon, authenticated;
grant execute on function public.student_touch_seen() to authenticated;

create function public.teacher_today_overview()
returns table(link_id uuid, student_label text, seen_today_at timestamptz, focus_seconds_today bigint, studying boolean)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
  day_start timestamptz := date_trunc('day', clock_timestamp() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  t timestamptz := clock_timestamp();
begin
  if uid is null or not private.homework_role(uid, 'teacher') then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
  select l.id, l.student_label,
    (select s.seen_at from private.student_last_seen s where s.student_id = l.student_id and s.seen_at >= day_start),
    coalesce((select sum(least(14400, f.elapsed_seconds
        + case when f.status = 'running' and f.running_since is not null
               then greatest(0, floor(extract(epoch from (t - f.running_since))))::bigint else 0 end))
      from public.focus_sessions f where f.student_id = l.student_id and f.started_at >= day_start), 0)::bigint,
    exists(select 1 from public.focus_sessions f where f.student_id = l.student_id and f.status = 'running'
      and f.elapsed_seconds + extract(epoch from (t - f.running_since)) < 14400)
  from public.homework_links l
  where l.teacher_id = uid and l.status = 'active' and private.homework_role(l.student_id, 'student')
  order by l.created_at;
end; $$;
revoke all on function public.teacher_today_overview() from public, anon, authenticated;
grant execute on function public.teacher_today_overview() to authenticated;
commit;
