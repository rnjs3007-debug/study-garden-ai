// 테스트가 운영 DB를 건드리지 않도록 막는 사전 검사(2026-12-07 사용자 요청).
// - 운영 주소는 코드에 쓰지 않고 .env.local의 PROD_SUPABASE_URL(비교 전용)로만 받는다.
// - NEXT_PUBLIC_SUPABASE_URL이 운영 주소와 같으면 즉시 실패한다. 비교값이 없어도 실패한다.
// - 테스트 프로젝트에 연결이 안 되면 '일시정지됐을 수 있음'을 안내한다(무료 프로젝트는 1주일 미사용 시 정지).
// 주소·키 값은 절대 출력하지 않는다.
import { existsSync } from "node:fs";

export class TestDatabaseGuardError extends Error {}

function hostOf(value) {
  try { return new URL(String(value).trim().replace(/\/+$/, "")).host.toLowerCase(); } catch { return null; }
}

/**
 * @param {{ env?: Record<string, string | undefined>, fetchImpl?: typeof fetch, checkConnection?: boolean, timeoutMs?: number }} [options]
 * @returns {Promise<{ mode: "no-db" | "test-db" }>}
 */
export async function assertTestDatabase(options = {}) {
  const env = options.env ?? process.env;
  const target = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  // DB 설정이 없으면 'DB 미연결 화면' 검사만 하는 모드라 운영 DB에 닿을 수 없다.
  if (!target) return { mode: "no-db" };
  const targetHost = hostOf(target);
  if (!targetHost) throw new TestDatabaseGuardError("중단: NEXT_PUBLIC_SUPABASE_URL 형식이 올바르지 않습니다(값은 출력하지 않음).");
  // 대시보드의 API 주소(…/rest/v1/)를 그대로 붙여 넣으면 로그인 요청이 404가 된다. 프로젝트 주소만 허용한다.
  if (new URL(target).pathname.replace(/\/+$/, "") !== "") throw new TestDatabaseGuardError("중단: NEXT_PUBLIC_SUPABASE_URL 끝에 경로(예: /rest/v1/)가 붙어 있습니다. https://<프로젝트>.supabase.co 까지만 적어 주세요(값은 출력하지 않음).");
  const prodHost = hostOf(env.PROD_SUPABASE_URL ?? "");
  if (!prodHost) throw new TestDatabaseGuardError("중단: 운영 DB 비교값 PROD_SUPABASE_URL이 .env.local에 없어 테스트를 실행하지 않습니다. 운영 Supabase 주소를 비교 전용으로 적어 주세요.");
  if (targetHost === prodHost) throw new TestDatabaseGuardError("중단: 테스트 대상 Supabase가 운영 프로젝트와 같습니다. .env.local을 테스트 전용 프로젝트로 바꾼 뒤 다시 실행하세요. 운영 DB에는 테스트를 실행하지 않습니다.");
  if (options.checkConnection === false) return { mode: "test-db" };
  const fetchImpl = options.fetchImpl ?? fetch;
  const pausedHint = "테스트 프로젝트에 연결할 수 없습니다. 테스트 프로젝트가 일시정지됐을 수 있음 — 무료 프로젝트는 1주일 동안 쓰지 않으면 일시정지됩니다. Supabase 대시보드에서 테스트 프로젝트를 열어 'Restore project'를 누른 뒤 몇 분 후 다시 실행하세요.";
  let status = 0;
  try {
    const response = await fetchImpl(`${target.replace(/\/+$/, "")}/auth/v1/health`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" },
      signal: AbortSignal.timeout(options.timeoutMs ?? 10000),
    });
    status = response.status;
  } catch {
    throw new TestDatabaseGuardError(`중단: ${pausedHint}`);
  }
  if (status >= 500 || status === 0) throw new TestDatabaseGuardError(`중단: (응답 ${status}) ${pausedHint}`);
  if (status < 200 || status >= 300) throw new TestDatabaseGuardError(`중단: 테스트 프로젝트 인증 서버 확인 실패(응답 ${status}). NEXT_PUBLIC_SUPABASE_URL(프로젝트 주소만)과 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY가 같은 테스트 프로젝트 값인지 확인하세요.`);
  return { mode: "test-db" };
}

// 명령줄에서 단독 실행: node scripts/test-db-guard.mjs
if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("scripts/test-db-guard.mjs")) {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  try {
    const { mode } = await assertTestDatabase();
    console.log(mode === "no-db" ? "DB 설정 없음: DB 미연결 화면 검사만 가능합니다." : "확인: 테스트 전용 Supabase 프로젝트에 연결됩니다(운영 프로젝트 아님).");
  } catch (error) {
    console.error(error instanceof TestDatabaseGuardError ? error.message : "중단: 사전 검사 중 알 수 없는 오류(값은 출력하지 않음).");
    process.exit(2);
  }
}
