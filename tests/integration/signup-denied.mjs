// Requires the Before User Created hook already enabled. Synthetic address only.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { assertTestDatabase, TestDatabaseGuardError } from "../../scripts/test-db-guard.mjs";
process.loadEnvFile(".env.local");
// 운영 DB 차단·일시정지 안내(scripts/test-db-guard.mjs). 운영 프로젝트면 여기서 멈춘다.
try { const { mode } = await assertTestDatabase(); if (mode === "no-db") { console.error("미실행: 테스트 DB 설정이 없습니다. 통과가 아닙니다."); process.exit(2); } }
catch (error) { console.error(error instanceof TestDatabaseGuardError ? error.message : "중단: DB 사전 검사 실패(값은 출력하지 않음)."); process.exit(2); }
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!key?.startsWith("sb_publishable_")) throw new Error("Publishable key required");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) },
});
const email = `sg-denied-${randomUUID()}@example.com`;
try {
  const { data, error } = await db.auth.signUp({ email, password: `Sg!${randomUUID()}Aa1` });
  console.log(JSON.stringify({ status: error?.status ?? null, code: error?.code ?? null, userCreated: !!data.user, sessionCreated: !!data.session, expectedMessage: error?.message === "Signup is not available. Contact your teacher." }));
  assert.equal(data.user, null);
  assert.equal(data.session, null);
  assert.equal(error?.status, 403);
  assert.equal(error?.message, "Signup is not available. Contact your teacher.");
  console.log("PASS: direct Auth signup denied by configured hook; user/session absent.");
} catch {
  console.error("FAIL: expected hook denial was not observed. Inspect synthetic signup records; no credentials printed.");
  process.exitCode = 1;
}
