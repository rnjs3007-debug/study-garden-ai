# 테스트 지도

- `unit/home-account-nav.test.ts`: 현재 서버 역할·오류별 홈 메뉴 및 metadata 위조 무시, 개인정보 비노출 mock 검사.
- `e2e/home-account.spec.ts`: 실제 학생 A 로그인→홈 메뉴→로그아웃→홈 로그인 메뉴 복귀, 320px/no-store. 실제 관리자 로그인 검사는 포함하지 않는다. trace/screenshot/video를 끈다.

2026-11-03 문의 DB 후속 결과: support-rls-smoke.sql은 사용자 승인 후 실제 개발 DB에서 역할 모의로 실행/rollback 완료, 잔여 fixture 0 확인. 파일의 NOT EXECUTED 주석은 최초 작성 상태이며 최신 실행 근거는 docs/TEST_REPORT.md. 실제 JWT/동시 요청 검사와 구별한다.

- `unit/support-*.test.ts`: 문의 입력/서버 액션/서버 역할 확인/51개 페이지 이동 mock 검사. DB 실행 증거가 아니다.
- `e2e/support-public.spec.ts`: 로그인 전 도움→복구, 학생/관리자 보호 경로→로그인, no-store, 작은 화면. 문의 작성·답변 실제 DB 흐름은 별도 검사 필요.
- `integration/support-rls-smoke.sql`: migration003 적용 후 별도 승인된 개발 DB용. 가상 Auth 행과 역할 모의 후 rollback. 실제 JWT/동시성 검사와 구분하며 현재 미실행. 실패 시 commit하지 말고 rollback한다.

- `e2e/student-flow.spec.ts`: 320px에서 홈→로그인→가입→로그인→복구→로그인 이동과 가로 넘침 검사. 공개 홈만 artifacts/ui에 캡처하며 실제 메일을 발송하지 않는다.
- `unit/auth-reset-ui.test.ts`: 비밀번호 변경 및 가입/복구 메일 요청 성공·실패 화면을 mock 렌더링으로 확인한다. 실제 메일 수신 검사를 대신하지 않는다.

- `unit/auth-confirm.test.ts`: callback 매개변수/만료 오류(mock)/provider 예외/성공 타입별 고정 목적지 10개. 실제 토큰 시간 만료 실검증이 아니다.
- `e2e/auth-link-security.spec.ts`: 실제 로컬 callback의 잘못된 매개변수·가짜 토큰 거부와 인증 없는 보호 화면 접근 차단.
- `e2e/security-boundaries.spec.ts`: 가상 A/B hidden ID 변조 Server Action 요청, HTML 입력 제한 우회, 세션 없는 저장 거부와 실제 DB 원본 불변/행 미생성. 시험 기록 보관 및 SDK local logout.

- `unit/plan-actions.test.ts`: 생성/수정/완료/취소/보관의 DB 오류·빈 결과·인가 실패·예외·성공을 mock하여 실패를 성공으로 표시하지 않는지 30개 검사.
- `e2e/plan-failure.spec.ts`: 실제 시험 A 로그인 후 브라우저→서버 액션 요청 1회 중단, pending/실패 안내/입력 유지/버튼 복구 확인, 연결 복구 후 수동 재시도·새로고침 시 한 행 유지, 가상 기록 보관. 실제 DB 장애나 저장 후 응답 유실은 재현하지 않는다.

- `unit/study-summary.test.ts`: 빈 목록·일부/전체 완료·중복 ID·취소·입력 불변성·서로 다른 시간 합산, 7개.
- `unit/pilot-validation.test.ts`: 제목/과목/날짜/시간 범위, 소유자 입력 무시, 이메일/비밀번호 경계, 21개.
- `e2e/home.spec.ts`: 실제 체크/취소/초기화/새로고침과 키보드/가로 넘침, 데스크톱/모바일 프로젝트 각각 실행.

아래 항목은 아직 **미구현·미검증**이다. Phase별 완료 기준으로 추가한다.

| 시기 | 필수 검증 |
| --- | --- |
| 2 | 가입/로그인, 익명 차단, pending 교사 차단, 학생 관리자 접근 차단, 역할 자기 승격 차단, 운영/개인 기록 분리 |
| 3 | 코드 생성/추측 제한, 연결 요청/승인/거절/해제 즉시 철회, N:M, 교사 A/B 분리, 학생 개인 계획 CRUD/저장/타인 수정 차단, 숙제 원본과 상태 분리 |
| 4 | 타이머 시작/중지/재개/종료, 새로고침/탭 전환, 기록 저장/과제 연결 |
| 5 | 두 독립 사용자 입퇴장 인원, 여러 탭 중복 제거, 끊김/재접속, 비공개 노출 금지, 위조 payload 대응 |
| 6 | XP 지급/중복/동시 요청/취소/일일 상한, 레벨 경계, 정원/원장 일치 |
| 7 | 역할별 전체 E2E, 모바일/접근성, 오류 복구, PWA 설치/갱신, 운영 보안 점검 |

DB 통합 검증에서는 서비스 키를 통한 접근과 실제 사용자 RLS 접근을 혼동하지 않는다. 현재 unit 함수의 중복 제거는 XP 원장 중복 방지 검증이 아니다.

## 학생 시험판 검증 코드 (실제 DB 연결 전에는 미검증)

- `e2e/pilot-setup.spec.ts`: Supabase 미설정 시 준비 중 안내와 쓰기 폼 비노출. 실제 프로젝트 환경에서는 건너뛴다.
- `e2e/pilot-live.spec.ts`: A 로그인 → 계획 등록/수정/완료 → 새로고침 → B에게 비노출 → A 재로그인 후 유지/취소/보관. 인증 환경 변수가 없으면 skipped이며 통과가 아니다.
- `integration/student-access.mjs`: 실제 사용자 JWT로 DB 허용/차단을 검사한다. SQL 정적 검토나 브라우저 화면 숨김을 RLS 검증으로 대신하지 않는다.

### 실제 RLS 검사 준비와 실행

학생 A/B만 준비된 경우 `npm run test:rls -- --students-only`로 부분 검사를 명시적으로 선택할 수 있다. 이 모드는 실제 JWT를 사용한 학생 간 분리/익명 차단/소유자 위조/역할 승격/입력 제약/저장 유지 검사다. 정지 학생·교사 검사는 미실행으로 출력하며, 전체 권한 검사 완료를 의미하지 않는다. 옵션 없는 기본 명령은 기존처럼 4개 계정을 모두 요구한다. 실제 사용자 계정이 아닌 가상 시험 계정만 설정한다.

1. 새 무료 개발 프로젝트에 `supabase/migrations/202611030001_student_pilot.sql`을 검토 후 적용한다. 기존 DB에 자동 적용하지 않는다. 먼저 가입한 계정은 이 마이그레이션의 가입 트리거가 실행되지 않았으므로, 마이그레이션 적용 후 가상 계정을 만든다.
2. 이메일이 확인된 서로 다른 가상 사용자 4명을 만든다. A/B는 active student, SUSPENDED는 suspended student, TEACHER는 active teacher다. 마지막 두 상태는 개발 프로젝트의 신뢰된 SQL 관리 경로에서만 설정한다. 앱 사용자에게 account_access 쓰기 권한을 주지 않는다. 실제 학생 계정을 사용하지 않는다.
3. `.env.local`에 기존 URL/publishable key 외 아래 값을 로컬로 입력한다. 비밀번호·토큰·전체 환경 파일을 채팅이나 Git에 붙이지 않는다.

```dotenv
RLS_TEST_A_EMAIL=
RLS_TEST_A_PASSWORD=
RLS_TEST_B_EMAIL=
RLS_TEST_B_PASSWORD=
RLS_TEST_SUSPENDED_EMAIL=
RLS_TEST_SUSPENDED_PASSWORD=
RLS_TEST_TEACHER_EMAIL=
RLS_TEST_TEACHER_PASSWORD=
```

4. `node tests/integration/student-access.mjs` 실행. Node 24에서 `.env.local`을 자동 읽는다. 누락은 종료 2(미실행), 실패는 종료 1, 실제 검사를 모두 통과하면 종료 0이다. 서비스 비밀 키를 넣지 않는다.
5. 검사는 가상 계획을 생성하고 마지막에 보관한다. 물리 삭제는 하지 않는다. 실패 시 남은 가상 기록을 개발 DB에서 확인한다.
6. 실제 브라우저 검사는 같은 환경 변수를 Playwright에 로드한 뒤 `npm run test:e2e -- tests/e2e/pilot-live.spec.ts --workers=1`로 실행한다. 여러 프로젝트가 같은 A 계정으로 동시에 로그아웃하면 세션이 충돌하므로 순차 실행한다. 실제 연결 환경에서 미연결 전용 테스트의 skip은 정상이며 실DB 테스트 통과를 뜻하지 않는다.

### 기존 JWT의 계정 상태 변경 검사

`node tests/integration/account-state-access.mjs`는 관리자가 함께 진행하는 개발 DB 전용 검사다. 관리자 도구 접근 없이 단독 실행하지 않는다.

- 가상 A를 최초 로그인한 뒤 JWT를 메모리에 고정한다. 출력된 UUID 외 계정은 변경하지 않는다.
- `WAIT suspended`: 관리자가 해당 UUID의 예상 active student 상태를 suspended student로 조건부 변경한 뒤 stdin에 `suspended` 입력.
- `WAIT teacher`: 예상 suspended student를 active teacher로 변경한 뒤 `teacher` 입력.
- `WAIT restored`: 예상 상태에서 원래 active student로 복원한 뒤 `restored` 입력. 스크립트가 원본 불변과 가상 계획 보관을 검사한다.
- 단계당 최대 5분. 실패/강제종료/시간 초과 시에도 관리자가 최초 UUID의 복원과 가상 기록 보관을 확인해야 한다. 이 스크립트는 관리자 키를 사용하거나 계정 상태를 직접 변경하지 않는다.
- 결과는 해당 동일 토큰 DB 접근 검사에만 해당하며, 신규 로그인/브라우저 화면/서버 액션 차단 전체를 대체하지 않는다.

### 메일 수동 검사 상세

Supabase의 Site URL/Redirect URLs를 앱 origin과 맞춘다. `.env.local`의 `NEXT_PUBLIC_SITE_URL`도 같은 origin이어야 한다. 확인 메일 템플릿 링크는 `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`, 복구 메일은 `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`로 설정한다. 사용자 입력 next URL은 받지 않는다. 회원가입 이메일 확인을 켜고 최소 비밀번호 길이 12를 Auth 설정에도 적용한다.

실제 메일 도착, 가입 확인, 만료/재사용 링크 거부, 비밀번호 재설정과 이전 비밀번호 거부, 발송 한도 오류 안내는 별도로 검사한다. 현재 위 DB 검사만으로 메일 발송이나 복구가 검증되지는 않는다. 발송 서비스 Free 설정·가입 제한·봇 방지·시험 대상 동의/삭제 정책·발신자 인증·백업 확인 전 실제 학생 공유를 완료로 선언하지 않는다.

정지 직전 발급된 JWT의 즉시 차단은 개발 관리자가 상태를 바꾸는 추가 검사가 필요하다. 현재 스크립트는 사전에 정지된 계정을 검사하므로 이 시나리오를 대신하지 않는다. 네트워크 단절 저장 실패, UI 입력 보존, 서버 액션 직접 변조도 추가 통합 검사 대상이다.
