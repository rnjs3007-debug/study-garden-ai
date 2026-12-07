-- 2026-12-07 사용자 승인(2026-11-12 공개 범위의 확장, plans/garden-v2-teacher-dates.md 7-1절 Q1·Q5):
-- 연결된(active) 선생님은 연결 시작일(한국 시간) 이후 ~ 오늘의 날짜를 골라, 학생별로
--   (1) 그날(한국 시간 자정~자정, 세션 시작 시각 기준) 정원 집중 시간 합계(세션당 4시간 상한)
--   (2) 본인이 낸 그날 마감 숙제(보관 제외)의 개수·학생 완료 개수와, 숙제별 제목·완료 여부 목록
--       (숙제 상세 안내·피드백·학생 상태 메모는 넣지 않는다. 최대 50개)
-- 만 볼 수 있다. 개인 알림장, 과목·할 일별 시간, 세션 목록, 접속 이력은 반환하지 않는다.
-- 연결 시작일보다 이전 날짜는 visible=false, 값은 null로 돌려준다(그 시기 기록은 보이지 않음).
-- 연결 시작일 = 활성 연결의 changed_at(대기→연결 또는 이메일 자동 연결 시각). 연결 후에는 바뀌지 않는다.
begin;
create function public.teacher_day_overview(p_date date)
returns table(link_id uuid, student_label text, connected_on date, visible boolean,
  focus_seconds bigint, homework_due integer, homework_done integer, homework jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
  t timestamptz := clock_timestamp();
  today date := (clock_timestamp() at time zone 'Asia/Seoul')::date;
  day_start timestamptz;
  day_end timestamptz;
begin
  if uid is null or not private.homework_role(uid, 'teacher') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_date is null or p_date < date '2000-01-01' or p_date > today then
    raise exception 'invalid date' using errcode = '22023';
  end if;
  day_start := p_date::timestamp at time zone 'Asia/Seoul';
  day_end := (p_date + 1)::timestamp at time zone 'Asia/Seoul';
  return query
  select l.id, l.student_label, c.connected_on, p_date >= c.connected_on,
    case when p_date >= c.connected_on then coalesce((select sum(least(14400, f.elapsed_seconds
        + case when f.status = 'running' and f.running_since is not null
               then greatest(0, floor(extract(epoch from (t - f.running_since))))::bigint else 0 end))
      from public.focus_sessions f
      where f.student_id = l.student_id and f.started_at >= day_start and f.started_at < day_end), 0)::bigint end,
    case when p_date >= c.connected_on then (select count(*)::integer from public.homework_assignments h
      where h.link_id = l.id and h.due_date = p_date and h.archived_at is null) end,
    case when p_date >= c.connected_on then (select count(*)::integer from public.homework_assignments h
      where h.link_id = l.id and h.due_date = p_date and h.archived_at is null and h.completed_at is not null) end,
    case when p_date >= c.connected_on then coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'done', x.completed_at is not null) order by x.created_at, x.id)
      from (select h.id, h.title, h.completed_at, h.created_at from public.homework_assignments h
        where h.link_id = l.id and h.due_date = p_date and h.archived_at is null
        order by h.created_at, h.id limit 50) x), '[]'::jsonb) end
  from public.homework_links l
  cross join lateral (select (l.changed_at at time zone 'Asia/Seoul')::date as connected_on) c
  where l.teacher_id = uid and l.status = 'active' and private.homework_role(l.student_id, 'student')
  order by l.created_at;
end; $$;
revoke all on function public.teacher_day_overview(date) from public, anon, authenticated;
grant execute on function public.teacher_day_overview(date) to authenticated;
commit;
