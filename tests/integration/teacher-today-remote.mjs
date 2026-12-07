// 원격 테스트 DB에서 선생님 '오늘 학생 현황'·'날짜별 공부 기록' 함수의 권한 경계를 확인한다.
// node tests/integration/teacher-today-remote.mjs
// publishable 키와 가상 계정만 쓴다. 값은 출력하지 않는다. 미설정은 통과가 아니다.
// 부작용: 학생 A/B 가상 계정의 '마지막 접속 시각'만 갱신될 수 있다(5분 단위).
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { existsSync } from "node:fs";
import { assertTestDatabase, TestDatabaseGuardError } from "../../scripts/test-db-guard.mjs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// 운영 DB 차단·일시정지 안내(scripts/test-db-guard.mjs). 운영 프로젝트면 여기서 멈춘다.
try { const { mode } = await assertTestDatabase(); if (mode === "no-db") { console.error("미실행: 테스트 DB 설정이 없습니다. 통과가 아닙니다."); process.exit(2); } }
catch (error) { console.error(error instanceof TestDatabaseGuardError ? error.message : "중단: DB 사전 검사 실패(값은 출력하지 않음)."); process.exit(2); }
const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "RLS_TEST_A_EMAIL", "RLS_TEST_A_PASSWORD", "RLS_TEST_B_EMAIL", "RLS_TEST_B_PASSWORD"];
const missing = required.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  console.error(`미실행: 비어 있거나 없는 설정 이름: ${missing.join(", ")}. 통과가 아닙니다.`);
  process.exit(2);
}
const hasTeacher = Boolean(process.env.TEACHER_TEST_EMAIL?.trim() && process.env.TEACHER_TEST_PASSWORD?.trim());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) { console.error("중단: publishable 키만 허용합니다."); process.exit(2); }
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) } });
const clients = [];
let step = "초기화";
let failed = false;
const seoulDay = (offset) => new Date(Date.now() + 9 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
const passed = (label) => console.log(`통과: ${label}`);
const denied = (result) => assert.equal(result.error?.code, "42501");
const signIn = async (email, password) => {
  const db = client(); clients.push(db);
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  assert.equal(error, null); assert.ok(data.user);
  return db;
};

try {
  step = "익명 사용자 함수 실행 차단";
  const anon = client();
  denied(await anon.rpc("teacher_today_overview"));
  denied(await anon.rpc("student_touch_seen"));
  denied(await anon.rpc("teacher_day_overview", { p_date: seoulDay(0) }));
  passed(step);

  for (const role of ["A", "B"]) {
    step = `학생 ${role}: 선생님 현황 함수 차단, 본인 접속 기록만 가능`;
    const db = await signIn(process.env[`RLS_TEST_${role}_EMAIL`], process.env[`RLS_TEST_${role}_PASSWORD`]);
    denied(await db.rpc("teacher_today_overview"));
    denied(await db.rpc("teacher_day_overview", { p_date: seoulDay(-1) }));
    const touch = await db.rpc("student_touch_seen");
    assert.equal(touch.error, null);
    passed(step);
  }

  if (hasTeacher) {
    step = "연결된 선생님: 오늘 현황 5개 항목만 반환";
    const teacher = await signIn(process.env.TEACHER_TEST_EMAIL, process.env.TEACHER_TEST_PASSWORD);
    const { data, error } = await teacher.rpc("teacher_today_overview");
    assert.equal(error, null); assert.ok(Array.isArray(data));
    const dayStart = Date.parse(`${new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)}T00:00:00+09:00`);
    for (const row of data) {
      assert.deepEqual(Object.keys(row).sort(), ["focus_seconds_today", "link_id", "seen_today_at", "student_label", "studying"]);
      if (row.seen_today_at) assert.ok(Date.parse(row.seen_today_at) >= dayStart, "오늘(한국 시간) 이전 접속이 보이면 안 됨");
      assert.ok(Number(row.focus_seconds_today) >= 0);
      assert.equal(typeof row.studying, "boolean");
    }
    const links = await teacher.from("homework_links").select("id").eq("status", "active");
    if (!links.error) assert.ok(data.every((row) => links.data.some((link) => link.id === row.link_id)), "본인 활성 연결만 보여야 함");
    console.log(`  (연결 학생 ${data.length}명, 오늘 접속 ${data.filter((row) => row.seen_today_at).length}명 — 이름·시각은 출력하지 않음)`);
    passed(step);

    step = "연결된 선생님: 날짜별 기록은 승인 항목만, 연결 전 날짜는 값 없음, 미래 날짜 거부";
    const dayKeys = ["connected_on", "focus_seconds", "homework", "homework_done", "homework_due", "link_id", "student_label", "visible"];
    for (const offset of [0, -1]) {
      const day = await teacher.rpc("teacher_day_overview", { p_date: seoulDay(offset) });
      assert.equal(day.error, null); assert.ok(Array.isArray(day.data));
      assert.deepEqual(day.data.map((row) => row.link_id).sort(), data.map((row) => row.link_id).sort(), "오늘 현황과 같은 활성 연결만");
      for (const row of day.data) {
        assert.deepEqual(Object.keys(row).sort(), dayKeys);
        if (row.visible) {
          assert.ok(Number(row.focus_seconds) >= 0 && row.homework_done <= row.homework_due && row.homework.length === Math.min(50, row.homework_due));
          for (const item of row.homework) assert.deepEqual(Object.keys(item).sort(), ["done", "id", "title"]);
        } else assert.ok(row.focus_seconds === null && row.homework_due === null && row.homework === null);
      }
    }
    const old = await teacher.rpc("teacher_day_overview", { p_date: "2000-01-01" });
    assert.equal(old.error, null);
    assert.ok(old.data.every((row) => row.visible === false && row.focus_seconds === null && row.homework === null), "연결 전 날짜는 값이 없어야 함");
    assert.equal((await teacher.rpc("teacher_day_overview", { p_date: seoulDay(1) })).error?.code, "22023");
    passed(step);

    step = "선생님: 학생 계획 직접 조회 차단";
    const plans = await teacher.from("study_plans").select("id,title").limit(5);
    if (plans.error) denied(plans); else assert.deepEqual(plans.data, []);
    const focus = await teacher.from("focus_sessions").select("id").limit(5);
    if (focus.error) denied(focus); else assert.deepEqual(focus.data, []);
    passed(step);
  } else {
    console.log("미실행: 선생님 가상 계정 설정(TEACHER_TEST_EMAIL/PASSWORD)이 없어 연결된 선생님 화면 검사는 하지 않았습니다.");
  }
} catch {
  failed = true;
  console.error(`실패: ${step}. 원본 응답은 출력하지 않습니다.`);
} finally {
  for (const db of clients) { try { await db.auth.signOut({ scope: "local" }); } catch { /* 검사 세션 정리 */ } }
}
console.log(failed ? "선생님 오늘 현황 원격 검사 실패" : hasTeacher ? "선생님 오늘 현황 원격 검사 통과" : "선생님 오늘 현황 원격 부분 검사 통과(선생님 계정 미실행)");
process.exitCode = failed ? 1 : 0;
