-- 2026-11-12 사용자 승인 방향: '내 계획'을 학생 본인 숙제 알림장으로 확장한다.
-- 1) 과목 칸에 학원·과외 이름 자유 입력(1~30자) 2) 예상 시간 선택 입력.
-- 기존 행은 모두 새 규칙을 만족하므로(6개 과목명, 1~1440분) 데이터 변경이 없다.
-- 권한(RLS·열 단위 grant)·정원 연결(focus_sessions.plan_id)·시간 합산 함수는 그대로 둔다.
begin;
alter table public.study_plans drop constraint study_plans_subject_check;
alter table public.study_plans add constraint study_plans_subject_check
  check (char_length(btrim(subject)) between 1 and 30);
alter table public.study_plans alter column minutes drop not null;
-- 기존 study_plans_minutes_check(1~1440)는 유지한다. NULL은 '예상 시간 없음'이다.
commit;
