// Trusted operator changes only the checkpoint user via a separate admin tool.
// This script never changes account_access and never refreshes its initial JWT.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { createClient } from "@supabase/supabase-js";
import { assertTestDatabase, TestDatabaseGuardError } from "../../scripts/test-db-guard.mjs";

const emit = (event, details = {}) => console.log(JSON.stringify({ event, ...details }));
if (process.argv.length !== 2) {
  emit("aborted", { message: "CLI 옵션은 허용하지 않습니다." });
  process.exit(2);
}
try {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
} catch {
  emit("aborted", { message: "환경 파일을 읽을 수 없습니다. 원문은 출력하지 않습니다." });
  process.exit(2);
}
// 운영 DB 차단·일시정지 안내(scripts/test-db-guard.mjs). 운영 프로젝트면 여기서 멈춘다.
try { const { mode } = await assertTestDatabase(); if (mode === "no-db") { console.error("미실행: 테스트 DB 설정이 없습니다. 통과가 아닙니다."); process.exit(2); } }
catch (error) { console.error(error instanceof TestDatabaseGuardError ? error.message : "중단: DB 사전 검사 실패(값은 출력하지 않음)."); process.exit(2); }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const email = process.env.RLS_TEST_A_EMAIL;
const password = process.env.RLS_TEST_A_PASSWORD;
let validKey = typeof key === "string" && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
try {
  if (key?.split(".").length === 3) validKey = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon";
  const parsed = new URL(url);
  assert.ok(["https:", "http:"].includes(parsed.protocol));
  assert.equal(parsed.username, ""); assert.equal(parsed.password, "");
} catch { validKey = false; }
if (!validKey || !email || !password) {
  emit("aborted", { message: "공개 publishable/anon 키, URL, 시험 계정 A 설정이 필요합니다. 비밀 키는 금지합니다." });
  process.exit(2);
}

const rl = createInterface({ input: process.stdin, terminal: false });
let pending;
let inputClosed = false;
rl.on("line", (line) => {
  if (!pending) return;
  const { resolve, reject, expected, timer } = pending;
  pending = undefined;
  clearTimeout(timer);
  if (line.trim() === expected) resolve();
  else reject(new Error("Unexpected checkpoint"));
});
rl.on("close", () => {
  inputClosed = true;
  if (pending) {
    clearTimeout(pending.timer);
    pending.reject(new Error("Input closed"));
    pending = undefined;
  }
});
const waitFor = (expected) => new Promise((resolve, reject) => {
  if (inputClosed) return reject(new Error("Input closed"));
  const timer = setTimeout(() => {
    pending = undefined;
    reject(new Error("Checkpoint timeout"));
  }, 300_000);
  pending = { resolve, reject, expected, timer };
  emit("WAIT", { state: expected, timeout_seconds: 300 });
});

const db = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15_000) }) },
});
let token;
let userId;
let planId;
let baselineConfirmed = false;
let restored = false;
let failed = false;
let step = "login";
const input = { subject: "수학", title: `가상 상태 RLS 검사 ${randomUUID()}`, target_date: "2026-11-03", minutes: 40 };
const rest = async (table, query, method = "GET", body) => {
  const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${table}?${query}`, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json();
  return { ok: response.ok, status: response.status, data };
};
const checkAccount = async (role, status) => {
  const result = await rest("account_access", `user_id=eq.${userId}&select=role,account_status`);
  assert.equal(result.ok, true);
  assert.deepEqual(result.data, [{ role, account_status: status }]);
};
const blocked = async (role, status) => {
  await checkAccount(role, status);
  for (const [method, body] of [["GET", undefined], ["PATCH", { title: "차단되어야 하는 수정", completed: true }], ["PATCH", { archived_at: new Date().toISOString() }]]) {
    const result = await rest("study_plans", `id=eq.${planId}&select=id`, method, body);
    assert.equal(result.ok, true); assert.deepEqual(result.data, []);
  }
  const result = await rest("study_plans", "select=id", "POST", input);
  assert.equal(result.ok, false); assert.equal(result.data?.code, "42501");
};
try {
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  assert.equal(error, null); assert.ok(data.session?.access_token); assert.ok(data.user?.id);
  token = data.session.access_token;
  userId = data.user.id;
  step = "baseline";
  await checkAccount("student", "active");
  baselineConfirmed = true;
  emit("baseline", { user_id: userId, initial_role: "student", initial_status: "active", message: "복원 필수: 실패·중단·시간 초과 시에도 관리자가 이 UUID를 student/active로 복원해야 합니다." });
  const result = await rest("study_plans", "select=id,student_id", "POST", input);
  assert.equal(result.ok, true); assert.equal(result.data.length, 1);
  planId = result.data[0].id;
  assert.ok(planId); assert.equal(result.data[0].student_id, userId);
  emit("checkpoint", { user_id: userId, plan_id: planId });
  step = "suspended";
  await waitFor("suspended");
  await blocked("student", "suspended");
  emit("passed", { state: step });
  step = "teacher";
  await waitFor("teacher");
  await blocked("teacher", "active");
  emit("passed", { state: step });
} catch {
  failed = true;
  emit("failed", { step, message: "원본 응답과 자격 증명은 출력하지 않습니다." });
} finally {
  if (baselineConfirmed) {
    try {
      await waitFor("restored");
      await checkAccount("student", "active");
      restored = true;
      emit("restored", { user_id: userId });
      if (planId) {
        try {
          const result = await rest("study_plans", `id=eq.${planId}&select=title,completed,archived_at`);
          assert.equal(result.ok, true);
          assert.deepEqual(result.data, [{ title: input.title, completed: false, archived_at: null }]);
        } finally {
          const result = await rest("study_plans", `id=eq.${planId}&select=id,archived_at`, "PATCH", { archived_at: new Date().toISOString() });
          assert.equal(result.ok, true); assert.equal(result.data.length, 1);
          assert.equal(result.data[0].id, planId); assert.ok(result.data[0].archived_at);
          emit("cleanup", { plan_id: planId, archived: true });
        }
      }
    } catch {
      failed = true;
      emit("recovery_failed", { user_id: userId, plan_id: planId, restored, message: "관리자가 계정 student/active 복원과 가상 계획 보관을 직접 확인해야 합니다." });
    }
  }
  try {
    const { error } = await db.auth.signOut({ scope: "local" });
    assert.equal(error, null);
  } catch {
    failed = true;
    emit("logout_failed", { message: "검사 세션 로컬 로그아웃 실패" });
  }
  token = undefined;
  rl.close();
}
emit("result", { passed: !failed, restored, exit_code: failed ? 1 : 0, message: "고정 JWT 상태 전환 검사만 해당합니다. 전체 RLS 검사가 아닙니다." });
process.exitCode = failed ? 1 : 0;
