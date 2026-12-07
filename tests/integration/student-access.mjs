// Run only against a disposable development project with synthetic test accounts.
// node --env-file=.env.local tests/integration/student-access.mjs
// Add --students-only for an explicitly partial A/B check.
// No service-role key is used. Missing prerequisites are NOT a passing result.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { assertTestDatabase, TestDatabaseGuardError } from "../../scripts/test-db-guard.mjs";

const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--students-only") || args.length > 1) {
  console.error("중단: 허용하는 옵션은 --students-only 하나뿐입니다.");
  process.exit(2);
}
const studentsOnly = args.includes("--students-only");
const roles = studentsOnly ? ["A", "B"] : ["A", "B", "SUSPENDED", "TEACHER"];
if (studentsOnly) console.log("부분 검사: 학생 A/B만 실행. 미실행: 정지 학생 접근 차단, 교사 접근 차단. 전체 RLS 통과가 아닙니다.");
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// 운영 DB 차단·일시정지 안내(scripts/test-db-guard.mjs). 운영 프로젝트면 여기서 멈춘다.
try { const { mode } = await assertTestDatabase(); if (mode === "no-db") { console.error("미실행: 테스트 DB 설정이 없습니다. 통과가 아닙니다."); process.exit(2); } }
catch (error) { console.error(error instanceof TestDatabaseGuardError ? error.message : "중단: DB 사전 검사 실패(값은 출력하지 않음)."); process.exit(2); }

const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", ...roles.flatMap((role) => [`RLS_TEST_${role}_EMAIL`, `RLS_TEST_${role}_PASSWORD`])];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  console.error(studentsOnly ? "미실행: 개발 DB 및 A/B 가상 계정 환경 변수가 필요합니다. 통과가 아닙니다." : "미실행: 개발 DB 및 A/B/정지 학생/교사 가상 계정 환경 변수가 필요합니다. 통과가 아닙니다.");
  // 이름만 출력한다. 값은 절대 출력하지 않는다.
  console.error(`비어 있거나 없는 설정 이름: ${missing.join(", ")}`);
  process.exit(2);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let publicKey = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
try {
  if (key.split(".").length === 3) publicKey = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon";
} catch { publicKey = false; }
if (!publicKey) {
  console.error("중단: publishable 또는 anon 키만 허용합니다."); process.exit(2);
}
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) } });
const created = [];
const clients = [];
const marker = `가상 RLS 검사 ${randomUUID()}`;
const input = { subject: "수학", title: marker, target_date: "2026-11-03", minutes: 40 };
let failed = false;
let step = "초기화";
const passed = (label) => console.log(`통과: ${label}`);
const denied = (result) => assert.equal(result.error?.code, "42501");
const hidden = (result) => {
  if (result.error) denied(result);
  else { assert.equal(result.error, null); assert.deepEqual(result.data, []); }
};

try {
  const users = {};
  for (const role of roles) {
    step = `${role} 가상 계정 로그인`;
    const db = client(); clients.push(db);
    const { data, error } = await db.auth.signInWithPassword({ email: process.env[`RLS_TEST_${role}_EMAIL`], password: process.env[`RLS_TEST_${role}_PASSWORD`] });
    assert.equal(error, null); assert.ok(data.user);
    users[role] = { db, id: data.user.id };
  }
  assert.equal(new Set(Object.values(users).map((user) => user.id)).size, roles.length);
  for (const role of ["A", "B"]) {
    step = `${role} 현재 활성 학생 사전조건`;
    const { data, error } = await users[role].db.from("account_access").select("role,account_status").eq("user_id", users[role].id).single();
    assert.equal(error, null); assert.equal(data.role, "student"); assert.equal(data.account_status, "active");
  }
  for (const role of ["A", "B"]) {
    step = `${role} 본인 생성`;
    const { data, error } = await users[role].db.from("study_plans").insert(input).select("*").single();
    assert.equal(error, null); assert.equal(data.student_id, users[role].id);
    users[role].plan = data;
    created.push({ db: users[role].db, id: data.id });
  }
  passed("학생 A/B 본인 계획 생성 및 조회");
  const { A, B, SUSPENDED, TEACHER } = users;
  step = "타인 계획 조회 및 변경 차단";
  let result = await A.db.from("study_plans").select("*").eq("id", B.plan.id);
  hidden(result);
  result = await A.db.from("study_plans").update({ title: "타인 변경 시도", completed: true, spent_minutes: 999, archived_at: new Date().toISOString() }).eq("id", B.plan.id).select("id");
  hidden(result);
  result = await B.db.from("study_plans").select("*").eq("id", B.plan.id).single();
  assert.equal(result.error, null); assert.equal(result.data.title, marker); assert.equal(result.data.completed, false); assert.equal(result.data.archived_at, null);
  passed(step);
  step = "소유자 위조 및 변경 차단";
  result = await A.db.from("study_plans").insert({ ...input, student_id: B.id }); denied(result);
  result = await A.db.from("study_plans").update({ student_id: B.id }).eq("id", A.plan.id); denied(result);
  result = await A.db.from("study_plans").select("student_id").eq("id", A.plan.id).single();
  assert.equal(result.error, null); assert.equal(result.data.student_id, A.id);
  passed(step);
  step = "역할 자기 승격 및 직접 계정 추가 차단";
  result = await A.db.from("account_access").update({ role: "admin" }).eq("user_id", A.id); denied(result);
  result = await A.db.from("account_access").insert({ user_id: A.id, role: "admin", account_status: "active" }); denied(result);
  result = await A.db.from("account_access").select("role,account_status").eq("user_id", A.id).single();
  assert.equal(result.error, null); assert.equal(result.data.role, "student"); assert.equal(result.data.account_status, "active");
  passed(step);
  step = "익명 읽기 및 쓰기 차단";
  const anon = client();
  result = await anon.from("study_plans").select("id").eq("id", A.plan.id); hidden(result);
  result = await anon.from("study_plans").insert(input); denied(result);
  passed(step);
  for (const [label, user] of (studentsOnly ? [] : [["정지 학생", SUSPENDED], ["교사", TEACHER]])) {
    step = `${label} 계획 접근 차단`;
    result = await user.db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
    assert.equal(result.error, null);
    assert.ok(label === "정지 학생" ? result.data.role === "student" && result.data.account_status === "suspended" : result.data.role === "teacher" && result.data.account_status === "active");
    result = await user.db.from("study_plans").insert(input); denied(result);
    result = await user.db.from("study_plans").select("id"); hidden(result);
    passed(step);
  }
  step = "DB 입력 제약";
  for (const invalid of [{ minutes: 0 }, { minutes: 1441 }, { spent_minutes: 0 }, { spent_minutes: 1441 }, { title: "   " }, { title: "x".repeat(121) }, { subject: "   " }, { subject: "x".repeat(31) }, { target_date: "2026-02-30" }]) {
    result = await A.db.from("study_plans").insert({ ...input, ...invalid });
    assert.ok((invalid.target_date ? ["22008", "22007"] : ["23514"]).includes(result.error?.code));
  }
  passed(step);
  step = "본인 수정/완료/취소/재로그인 후 유지";
  result = await A.db.from("study_plans").update({ title: `${marker} 수정`, minutes: 20, spent_minutes: 35, completed: true }).eq("id", A.plan.id).select("id").single(); assert.equal(result.error, null);
  result = await A.db.auth.signOut({ scope: "local" }); assert.equal(result.error, null);
  result = await A.db.auth.signInWithPassword({ email: process.env.RLS_TEST_A_EMAIL, password: process.env.RLS_TEST_A_PASSWORD }); assert.equal(result.error, null);
  result = await A.db.from("study_plans").select("*").eq("id", A.plan.id).single();
  assert.equal(result.error, null); assert.equal(result.data.completed, true); assert.equal(result.data.minutes, 20); assert.equal(result.data.spent_minutes, 35); assert.equal(result.data.title, `${marker} 수정`);
  result = await A.db.from("study_plans").update({ completed: false }).eq("id", A.plan.id).select("completed").single(); assert.equal(result.error, null); assert.equal(result.data.completed, false);
  passed(step);
  step = "물리 삭제 차단 및 목록 보관";
  result = await A.db.from("study_plans").delete().eq("id", A.plan.id); denied(result);
  result = await A.db.from("study_plans").update({ archived_at: new Date().toISOString() }).eq("id", A.plan.id).select("id").single(); assert.equal(result.error, null);
  result = await A.db.from("study_plans").select("id").eq("id", A.plan.id).is("archived_at", null); assert.equal(result.error, null); assert.deepEqual(result.data, []);
  passed(step);
} catch {
  failed = true;
  console.error(`실패: ${step}. 비밀정보 보호를 위해 원본 응답은 출력하지 않습니다. 개발 DB 설정과 해당 검사를 확인하세요.`);
} finally {
  for (const { db, id } of created) {
    try { const { data, error } = await db.from("study_plans").update({ archived_at: new Date().toISOString() }).eq("id", id).select("id").single(); assert.equal(error, null); assert.equal(data.id, id); }
    catch { failed = true; console.error("가상 검사 기록 보관 실패: 개발 DB에서 테스트 기록을 확인하세요."); }
  }
  for (const db of clients) {
    try { const { error } = await db.auth.signOut({ scope: "local" }); assert.equal(error, null); }
    catch { failed = true; console.error("검사 세션 로그아웃 실패: 원본 응답은 출력하지 않습니다."); }
  }
}
console.log(failed ? "RLS 검사 실패" : studentsOnly ? "실제 사용자 JWT 학생 A/B 부분 검사 통과. 정지 학생/교사 미실행 — 전체 RLS 통과가 아닙니다 (메일 및 브라우저 E2E는 별도)." : "실제 사용자 JWT를 사용한 RLS 검사 통과 (메일 및 브라우저 E2E는 별도)");
process.exitCode = failed ? 1 : 0;
