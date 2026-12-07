# DB와 RLS 설계 및 구현 상태

2026-11-04 MCP 재인증 후 정원/숙제/시간 합산 migration `202611040001`~`003`을 원격 적용했다. 원격 이력은 garden=20261104060546, homework=20261104060558, plan_focus_totals=20261104060604. 기존 학생 계획·문의·가입 허용 SQL도 유지된다. 원격 SQL 역할 모의 검사와 브라우저 검증 결과는 TEST_REPORT를 따른다. 아래 관계/제약은 초기 설계이고 실제 구현 계약은 migration과 통합 SQL 검사를 우선한다.

새 구현: focus_sessions와 private.garden_presence, homework_links/homework_assignments 및 private.homework_connection_codes/homework_audit. 집중 세션은 개인 계획을 선택적으로 참조하며 숙제 타이머 연결과 XP 원장은 아직 없다. 학생 직접 테이블 쓰기 대신 역할을 검증하는 RPC를 사용하고 SELECT는 RLS로 제한한다. 시간 합산 RPC는 SECURITY INVOKER로 호출자 RLS를 유지한다. 교사 연결은 학생의 명시적 승인 후 유효하며, 해제 후 교사 접근은 차단하고 학생은 과거 숙제를 읽을 수 있다.

## 관계/제약
`auth.users`의 UUID를 참조하는 `profiles`와 서버 관리 `account_access`를 분리한다. 학생은 연결 없이 생성된다. `teacher_student_links`의 teacher_id/student_id 쌍은 UNIQUE이며 요청/승인/거절/해제 상태와 시각을 가진다. 재요청 이력은 별도 이벤트/감사로 보존한다. 재연결 시 과거 숙제를 다시 공유할지 결정 전에는 자동 복구하지 않는다.

개인 계획과 선생님 숙제는 소유권이 달라 별도 테이블이다. 통합 '오늘' 화면은 허용된 두 조회 결과를 source_type과 함께 합친다. 사용자 입력으로 source 소유권을 바꾸지 못한다. `assignment_progress`의 수행 상태와 `assignment_reviews`의 선생님 확인을 별도로 저장한다. 완료 취소/과제 수정 후 기존 확인의 유효성은 버전으로 검증한다.

집중 세션은 개인 계획 또는 숙제 중 최대 하나를 참조한다(두 nullable FK + CHECK). 종료/보상 계산은 서버가 검증하며 브라우저 경과 시간만으로 무제한 보상하지 않는다. 완료 이벤트의 version/source_id로 XP 중복 키를 만든다.

## 테이블별 접근 초안
S=학생 본인, T=활성 연결의 해당 숙제 작성 선생님, A=운영 관리자, F=검증된 제한 함수. 모든 행에는 계정 상태 검사도 적용한다. D의 보관은 논리 삭제이며 실제 계정 삭제/보존 정책은 공개 전 별도 설계한다.

| 테이블/주요 필드 | SELECT | INSERT | UPDATE | DELETE/보관 | 연결 해제 영향 |
| --- | --- | --- | --- | --- | --- |
| profiles(id, nickname) | 본인, 허용 최소 프로필만 별도 조회 | 가입 F | 본인 닉네임만 | 계정 삭제 F | 본인 유지 |
| account_access(user_id, role, teacher_status, account_status) | 본인/A | 가입 F(학생 또는 pending 교사) | A 제한 F | 계정 삭제 F | 관계와 독립 |
| student_connection_codes(student_id, code_hash, rotated_at) | 본인 제한 조회 F | F | 본인 재발급 F | F | 코드로 과거 관계 복원 불가 |
| teacher_student_links(teacher_id, student_id, status, generation) | 당사자/A 운영 정보 | 승인 교사 요청 F | 학생 승인/거절·양측 해제 F | 직접 삭제 금지 | 즉시 T 접근 거부 |
| subjects(id, label, enabled) | 인증 사용자 | A | A | 미참조만 A, 나머지 비활성 | 무관 |
| study_goals(id, student_id, title, target_date) | S | S | S | S 보관 | 유지 |
| study_plans(id, student_id, goal_id, subject_id, title, target_date, minutes, amount, priority, note, status) | S | S | S | S 보관 | 유지 |
| assignments(id, teacher_id, student_id, link_generation, subject_id, title, detail, starts_at, due_at, version) | S/T | T | T 원본만 | T 보관, 학생 기록 유지 | S 읽기 보관; T 불가 |
| assignment_tasks(id, assignment_id, title, sort_order) | 원본과 동일 | T | T | T 보관 | 원본과 동일 |
| assignment_progress(assignment_id, student_id, status, version, completed_at) | S/T | S F | S 상태 F | 직접 삭제 금지 | S 보관; T 불가 |
| assignment_task_progress(task_id, student_id, completed) | S/T | S F | S F | 원본 보관에 종속 | S 보관; T 불가 |
| assignment_reviews(id, assignment_id, progress_version, teacher_id, feedback, reviewed_at) | S/T | T F | T 정정 F/감사 | 직접 삭제 금지 | S 보관; T 불가 |
| study_sessions(id, student_id, plan_id, assignment_id, started_at, paused_ms, ended_at, note) | S | S F | S F(유효 상태 전이) | S 보관 F | 유지 |
| sharing_preferences(student_id, teacher_id, weekly_summary_allowed) | 당사자 | S | S | S | 즉시 무효 |
| xp_rules(id, version, action, amount, daily_cap, effective_at) | 적용 규칙 조회 | A F | 새 버전 F | 사용 버전 삭제 금지 | 무관 |
| xp_transactions(id, student_id, event_key, rule_version, delta, reversal_of, created_at) | S | 보상 F만 | 금지 | 금지, 상쇄 원장 추가 | 유지 |
| achievements(id, criteria_version, label) | 인증 사용자 | A F | 버전 추가 | 비활성만 | 무관 |
| student_achievements(student_id, achievement_id, awarded_at) | S | F | F 정정/감사 | F 취소/감사 | 유지 |
| garden_progress(student_id, xp_total, level, stage) | S | F | F 캐시 갱신 | 캐시 재구축만 F | 유지 |
| service_settings(key, value, version) | A; 공개 설정은 제한 뷰 | A F | A F | A F | 무관 |
| admin_audit_logs(id, actor_id, action, target_id, reason, created_at) | A | 관리 변경 트랜잭션 F | 금지 | 앱 경로에서 금지 | 유지 |

연결 코드는 로그인 수단이 아니다. 암호학적 난수로 충분한 엔트로피(예: 80비트 이상)를 생성하고 재발급을 허용한다. 원문 코드 조회/표시 방식은 암호화 보관 또는 최초 표시+재발급 중 Phase 3에서 확정한다. 예시 STU-7K29QX의 짧은 길이를 그대로 보안 기준으로 사용하지 않는다. 코드 조회 RPC는 열거 방지·계정/IP 제한·일반화 응답을 적용하고 학생 개인정보를 반환하지 않는다. 승인·중복·재요청 경쟁 조건을 트랜잭션으로 처리한다.

## 인덱스와 불변 조건
- 모든 PK는 UUID(운영 설정 등은 자연 키 가능). FK 삭제 정책은 기본 RESTRICT로 시작하고 보존/계정 삭제 흐름을 별도로 설계한다.
- links UNIQUE(teacher_id, student_id), 조회 인덱스(student_id, status), (teacher_id, status).
- plans(student_id, target_date), assignments(student_id, due_at), (teacher_id, student_id), sessions(student_id, started_at).
- progress UNIQUE(assignment_id, student_id), checklist progress UNIQUE(task_id, student_id). 참조 학생이 원본 숙제의 학생과 같은지 복합 FK/제한 함수로 보장한다.
- xp UNIQUE(student_id, event_key), reversal_of UNIQUE, 원장(student_id, created_at). 일일 상한은 학생·날짜 단위 잠금과 원장 트랜잭션에서 검사한다. 토글 재지급은 같은 의미의 이벤트로 중복을 차단한다.
- CHECK: 분/분량 범위, 날짜 순서, 상태 enum, 역할별 승인 상태, 시간 역전 방지. 권한 없는 owner/student/teacher FK 변경은 RLS만이 아니라 컬럼 권한/함수로 차단한다.

## 정책 검증 전략
각 테이블 RLS 활성화, 익명 기본 거부, SELECT/INSERT/UPDATE/DELETE별 정책과 WITH CHECK를 작성한다. SECURITY DEFINER 사용 시 고정 search_path, 실행 권한 축소, auth.uid 검증, 대상/관계 재검사를 필수로 한다. 뷰도 RLS 우회를 피하도록 보안 모드를 확인한다.

두 학생·두 교사·pending 교사·운영 관리자 가상 계정과 익명 요청을 준비한다. service role로 테스트를 통과시키지 말고 각 사용자 JWT로 직접 호출해 기대 허용/거부를 검사한다. 해제/정지 직후 기존 토큰 재사용도 테스트한다. 운영 관리자에게 학습 내용 조회 권한을 주지 않은 상태에서 집계가 가능한지 검증한다.

## 학생 이메일 등록으로 연결 변경 — 2026-11-04
- migration202611040004는 교사별 이메일 등록, 가입 인증 이후 자동 연결, 대기 취소를 추가하고 기존 코드 RPC를 차단한다. 기존 숙제와 연결 이력을 삭제하지 않는다. 이메일은 등록한 활성 교사만 조회하며 클라이언트 직접 쓰기는 거절한다.
- 계정 삭제 사전검사/실행/롤백 실습에 이메일 등록도 포함한다. 운영 적용·검사 결과는 TEST_REPORT를 따른다.
