# 아키텍처 초안

## 정원·숙제 구현 — 2026-11-04 (원격 적용 대기)
- 정원 RPC는 현재 active student를 확인하며 본인 한 개의 진행 세션을 직렬화한다. 초당 화면 갱신은 브라우저 안에서 하고 서버 시각으로 시작/정지/종료를 계산, 한 세션4시간 상한. 탭 종료는 자동 종료가 아니며 UI에 안내한다.
- 익명 접속은 기본 미참여. 참여+실행+보이는 탭에서60초 간격 갱신,150초 유효, 화면은 마지막 확인 시각과 수동 갱신 제공. 이름/이메일/개별 ID를 공유하지 않는다.40자리는 시각 표시 한도이며 실제 입장 제한이 아니다.
- 성장: 저장 누적60분당 단계. 실행 중 미저장 성장 미리보기와 확정 기록을 구분. 소리 재생/오디오 다운로드 없음. XP 원장·랭킹은 이번 범위가 아니다.
- 숙제: 운영자가 지정한 teacher 역할만 사용. 학생 일회용 연결 코드→교사 요청→학생 승인. 현재 활성 연결과 계정 상태를 각 RPC/RLS에서 확인. 읽음/완료/version별 교사 검토 분리. 해제 후 학생 기록은 읽기 전용, 교사 접근 차단.
- 개인정보 정책/역할 지정/실기기/실제 Auth 검증은 별도 사람 확인 사항. MCP 인증 갱신 오류로 원격 migration 적용은 아직 하지 않았다. 로컬 PostgreSQL 역할 검사는 실제 Auth 검증과 구분한다.

## 비공개 문의함 (2026-11-03, DB 적용 전)
- 공개 `/help`는 복구/기존 선생님 연락 안내만 제공한다. `/support`는 active student, `/admin/support`는 active admin을 서버의 현재 account_access로 확인한다.
- 문의/답변은 사용자 세션으로 DB 접근하며 RLS/열별 grant를 추가하는 migration003을 준비했다. 다른 학생 문의 비노출, 관리자에게 학습 계획 읽기 권한 추가 없음. 일반 가입에서 관리자 생성 없음.
- private quota 행의 원자 갱신으로 KST 일5/미처리10을 제한하고, 관리자 답변/상태 변경은 원문 없는 private 감사 기록을 남기도록 설계했다. 실제 DB 실행/동시성 검증 전이다.
- 문의 접수/처리 완료는 계정 완전 삭제가 아니다. 실제 관리자 지정/DB 적용은 별도 승인 대상으로 유지한다.

## 현재 구현
Windows → Node 24/npm 11 → Next.js App Router + React + TypeScript. Tailwind CSS 4와 프로젝트 CSS. `page.tsx`는 서버 컴포넌트, 계획 체크만 클라이언트 컴포넌트. `study-summary.ts`는 React/DB에 의존하지 않는 계산 함수다. 외부 폰트·API 없이 빌드된다.

## 학생 시험판 구조 (2026-11-03 구현 승인, 실제 연결 검증 별도)
브라우저 → Next.js 서버의 인증/입력/역할 검증 → 사용자의 세션으로 Supabase PostgreSQL 접근 → RLS가 행별 접근을 다시 검사한다. Auth와 Realtime은 Supabase, 별도 Express 서버나 ORM은 초기에는 추가하지 않는다.

- 인증: `@supabase/ssr` 브라우저/서버 클라이언트를 분리한다. Next.js의 비동기 `cookies()`와 설치 당시 SSR API를 확인한다.
- Next.js 16의 `proxy.ts`는 토큰 갱신/쿠키 전달용이다. 페이지 숨김이나 Proxy만으로 권한을 보장하지 않는다. 각 Server Action/Route Handler/데이터 접근 경계에서 검증한다.
- `getClaims()`로 서명 검증, 필요한 경우 `getUser()`로 현재 사용자 확인. `getSession()`이 돌려준 user를 서버 권한의 근거로 신뢰하지 않는다. 역할·승인·이용 제한·연결은 현재 DB 상태를 조회하여 오래된 JWT 권한에 의존하지 않는다.
- 민감한 응답은 사용자 간 캐시 공유를 금지한다. 쿠키 갱신 응답을 임의 재작성해 Set-Cookie를 잃지 않는다.
- 읽기는 RLS 적용 사용자 클라이언트. 여러 행을 함께 바꾸는 연결 승인/XP 지급 등은 제한된 DB 함수와 트랜잭션을 검토한다. 관리자 처리를 위해 모든 요청에 service role을 쓰지 않는다.
- 역할값·소유자 ID·XP 값은 클라이언트 입력을 신뢰하지 않는다. DB FK/CHECK/UNIQUE와 함수 권한으로 불변 조건을 보장한다.
- 시간은 DB에서 UTC timestamptz, 사용자 날짜 경계는 초기 Asia/Seoul. 타이머는 tick 횟수 대신 시작 시각/누적 일시정지 시간/종료 시각으로 재계산한다.
- Presence는 기본 비공개. 인증된 비공개 채널 정책과 최소 익명 payload. sync 때 전체 상태에서 집계하고 join/leave 수를 단순 가감하지 않는다. 연결 불명은 0명으로 단정하지 말고 상태를 표시한다.
- 익명 공개 식별자의 서버 발급·사용자별 중복 제거 및 위조 방지는 Phase 5 설계/실험 항목이다. 클라이언트가 보낸 이름/ID를 신뢰해 집계하지 않는다.
- XP는 서버 원장 트랜잭션. 조회용 성장 상태는 원장에서 도출하거나 재구축 가능한 캐시로 관리한다.

## 폴더 확장 원칙
현재 `src/app`, `src/components`, `src/lib`, `tests`, `scripts`, `docs`, `plans`만 둔다. Phase 2에서 실제 필요 시 `src/lib/supabase`, `supabase/migrations`, `tests/integration`을 추가한다. 빈 서비스/리포지토리 추상화는 미리 만들지 않는다.

## 공식 문서 확인 (2026-11-02)
- [Next.js 설치/린트](https://nextjs.org/docs/app/getting-started/installation): build와 lint 분리.
- [Supabase SSR 클라이언트](https://supabase.com/docs/guides/auth/server-side/creating-a-client?queryGroups=framework&framework=nextjs): 쿠키/Proxy 흐름.
- [Supabase Next.js 튜토리얼](https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs): 검증 API 선택.
- [Presence](https://supabase.com/docs/guides/realtime/presence): sync/join/leave.
- [Vitest](https://vitest.dev/guide/): 현재 버전의 Node 요구사항 확인.

여기서 제안한 보안은 아직 구현·검증되지 않았다. Phase 2 시작 시 라이브러리 실제 버전과 공식 문서를 재확인한다.
