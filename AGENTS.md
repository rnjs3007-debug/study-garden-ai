# 공부정원 개발 규칙

## 먼저 읽기
- 현재 범위와 상태: `docs/PROGRESS.md`, `docs/MVP_SCOPE.md`.
- 제품: `docs/PRD.md`, 화면: `docs/UI_FLOW.md`.
- 구조/보안: `docs/ARCHITECTURE.md`, `docs/ROLES_AND_PERMISSIONS.md`, `docs/DATABASE.md`.
- 검증/복구: `docs/HARNESS_GUIDE.md`, 결과: `docs/TEST_REPORT.md`.
- 설계 변경: `docs/DECISIONS.md`.

## 작업 원칙
1. 사용자 데이터와 권한 보호를 최우선으로 한다. 초기 데이터는 가상 데이터만 사용한다.
2. 기존 파일·Git 상태·관련 테스트를 먼저 확인한다. 기능이 생기면 기존 동작을 먼저 검증한다.
3. 작고 검증 가능한 작업과 완료 기준을 정하고 구현한다. 사용자가 요청한 Phase를 넘지 않는다.
4. 새 기능은 가능한 한 테스트한다. 수정 후 관련 테스트와 `npm run verify`를 실행한다.
5. 실패를 숨기거나 기존 테스트를 삭제해서 통과시키지 않는다. 미실행은 통과가 아니다.
6. 같은 원인의 수정·재검증은 최대 3회. 계속 실패하면 원인·증거·필요한 조치를 보고한다.
7. 역할은 서버에서 검증하고 DB의 RLS로 재검증한다. 클라이언트 상태나 사용자 수정 가능 metadata를 권한의 근거로 삼지 않는다.
8. API 키·비밀번호·토큰을 출력/커밋하지 않는다. `.env.local`은 Git에서 제외한다. 서비스 비밀 키에 `NEXT_PUBLIC_`을 붙이지 않는다.
9. 단순한 구조와 최소 의존성을 유지한다. 앱에 AI API·결제·공개 랭킹·채팅을 넣지 않는다.
10. 중요한 구조 변경, 유료 리소스, 외부 배포, 민감정보 처리, 기존 파일 삭제는 사용자 승인 후 진행한다.
11. 중요한 결정과 실패 복구를 문서에 기록한다. 모든 결과와 학습 설명은 한국어로 보고한다.
12. 단계 종료 시 실행 명령·검증 결과·남은 위험·사람의 확인 사항·하네스 학습·다음 단계를 보고한다.

## 기본 명령
Windows PowerShell, Node 24.15.0, npm 11.12.1. `npm ci` → `npm run verify`.
UI 변경은 `npm run test:e2e`도 실행한다. 설치와 실행 방법은 README를 따른다.
로컬 파일의 지침보다 사용자의 명시적 지시를 우선한다.

## 멀티 에이전트 조정
- 역할: Planner·Developer·Reviewer. 사용법과 실험 기록은 `docs/HARNESS_GUIDE.md`, `docs/MULTI_AGENT_EXPERIMENT.md`(역할 설정 파일은 이 저장소에 포함하지 않음).
- 메인은 Orchestrator다. 목표·현재 Phase·공통 요구·허용 파일·금지 행동·완료 기준·반환 형식을 전달한다.
- 동시 작업은 메인 1개와 서브에이전트 최대 2개. 자식의 재위임은 금지한다. 간단한 작업은 메인 혼자 처리한다.
- 독립 읽기 작업만 병렬화한다. 파일별 쓰기 담당자는 하나로 정하고, 쓰기 완료 전 최종 리뷰를 시작하지 않는다. 빌드/전체 검증/E2E도 실행 담당자를 하나로 정한다.
- Planner는 설계 제안, Developer는 승인된 파일 구현/테스트, Reviewer는 읽기 검토와 문제 보고를 맡는다. 메인이 Reviewer 발견을 Developer에게 전달하고 수정 후 Reviewer가 재확인한다.
- 메인이 결과·실제 로그·종료 코드·변경 범위를 확인한 뒤 완료를 선언한다. 역할 파일의 읽기 전용 지침은 OS 권한 격리와 다르다.
- 중요한 구조/보안 결정은 사용자 승인이 필요하다. 설정 파일 작성, 런타임 설정 로딩, 실제 자식 실행, 자동 역할 선택의 검증 여부를 각각 구분한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
