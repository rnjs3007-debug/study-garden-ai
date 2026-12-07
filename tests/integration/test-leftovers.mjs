// 가상 학생 A/B 계정에 남은 '테스트 표식' 계획(보관되지 않은 것)의 개수를 확인한다.
// node tests/integration/test-leftovers.mjs            → 개수만 출력
// node tests/integration/test-leftovers.mjs --archive  → 표식이 붙은 항목만 보관(물리 삭제 아님)
// 표식은 E2E·RLS 검사가 붙이는 제목 접두어뿐이다. 사용자가 직접 적은 항목은 건드리지 않는다.
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { assertTestDatabase, TestDatabaseGuardError } from "../../scripts/test-db-guard.mjs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// 운영 DB 차단·일시정지 안내(scripts/test-db-guard.mjs). 운영 프로젝트면 여기서 멈춘다.
try { const { mode } = await assertTestDatabase(); if (mode === "no-db") { console.error("미실행: 테스트 DB 설정이 없습니다. 통과가 아닙니다."); process.exit(2); } }
catch (error) { console.error(error instanceof TestDatabaseGuardError ? error.message : "중단: DB 사전 검사 실패(값은 출력하지 않음)."); process.exit(2); }
const archive = process.argv.includes("--archive");
const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "RLS_TEST_A_EMAIL", "RLS_TEST_A_PASSWORD", "RLS_TEST_B_EMAIL", "RLS_TEST_B_PASSWORD"];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) { console.error(`미실행: 비어 있거나 없는 설정 이름: ${missing.join(", ")}`); process.exit(2); }
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) { console.error("중단: publishable 키만 허용합니다."); process.exit(2); }
const MARKERS = ["가상 브라우저 검사 ", "가상 저장 실패 검사 ", "가상 RLS 검사 ", "가상 보안 검사", "가상 서버 변조"];
let failed = false;
for (const role of ["A", "B"]) {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const { error } = await db.auth.signInWithPassword({ email: process.env[`RLS_TEST_${role}_EMAIL`], password: process.env[`RLS_TEST_${role}_PASSWORD`] });
    if (error) throw new Error("login");
    const { data, error: readError } = await db.from("study_plans").select("id,title").is("archived_at", null);
    if (readError) throw new Error("read");
    const leftovers = data.filter((row) => MARKERS.some((marker) => row.title.startsWith(marker)));
    console.log(`학생 ${role}: 보관 안 된 테스트 표식 항목 ${leftovers.length}개 (전체 보관 안 된 항목 ${data.length}개)`);
    if (archive && leftovers.length) {
      const { data: done, error: archiveError } = await db.from("study_plans").update({ archived_at: new Date().toISOString() }).in("id", leftovers.map((row) => row.id)).select("id");
      if (archiveError || done.length !== leftovers.length) throw new Error("archive");
      console.log(`  → ${done.length}개 보관 완료`);
    }
  } catch (error) {
    failed = true;
    console.error(`학생 ${role}: 확인 실패(${error.message}). 원본 응답은 출력하지 않습니다.`);
  } finally {
    await db.auth.signOut({ scope: "local" }).catch(() => {});
  }
}
process.exitCode = failed ? 1 : 0;
