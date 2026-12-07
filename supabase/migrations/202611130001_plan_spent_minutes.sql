-- 알림장 '직접 적은 걸린 시간'(2026-11-13 사용자 승인 방향).
-- 학원·과외처럼 정원 타이머 밖에서 한 시간을 학생이 직접 적는다. 비우면 null.
-- 화면의 '실제 시간' = 정원 타이머 합계 + 이 값. 선생님 오늘 현황은 계속 타이머 기록만 쓴다(이 칸을 읽지 않음).
begin;
alter table public.study_plans add column spent_minutes integer
  check (spent_minutes between 1 and 1440);
-- 기존 열 단위 권한에 이 열만 추가한다. 소유자 RLS 정책은 그대로 적용된다.
grant insert (spent_minutes), update (spent_minutes) on public.study_plans to authenticated;
commit;
