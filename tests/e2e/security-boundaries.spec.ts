import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

test.use({ trace: "off", screenshot: "off", video: "off" });

test("실제 서버 액션: 타인 ID 조작·입력 제약 우회·세션 없는 저장 거부", async ({ page, context }) => {
  test.setTimeout(120000);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const emailA = process.env.RLS_TEST_A_EMAIL;
  const passwordA = process.env.RLS_TEST_A_PASSWORD;
  const emailB = process.env.RLS_TEST_B_EMAIL;
  const passwordB = process.env.RLS_TEST_B_PASSWORD;
  test.skip(!url || !key || !emailA || !passwordA || !emailB || !passwordB, "미실행: 개발 DB 공개 키와 가상 학생 A/B가 필요합니다.");
  let publicKey = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key!);
  try {
    if (key!.split(".").length === 3) publicKey = JSON.parse(Buffer.from(key!.split(".")[1], "base64url").toString()).role === "anon";
  } catch { publicKey = false; }
  expect(publicKey, "공개 키만 허용").toBe(true);
  const client = () => createClient(url!, key!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) },
  });
  const A = client();
  const B = client();
  const marker = `가상 보안 검사 ${randomUUID()}`;
  const ownTitle = `${marker} A`;
  const otherTitle = `${marker} B`;
  const invalidTitle = `${marker} 입력`;
  const unauthTitle = `${marker} 세션`;
  let bId: string | undefined;
  let snapshot: unknown;
  const create = page.locator("section").filter({ has: page.getByRole("heading", { name: "알림장에 적기", exact: true }) });
  const row = page.locator(".notebook-day ul > li").filter({ has: page.getByRole("heading", { name: ownTitle, exact: true }) });
  const assertBUnchanged = async () => {
    const result = await B.from("study_plans").select("title,subject,minutes,target_date,completed,archived_at,student_id").eq("id", bId!).single();
    expect(result.error === null, "B 원본 조회 성공").toBe(true);
    expect(result.data).toEqual(snapshot);
  };
  // Wait for actual action responses, without recording headers, bodies, or cookies.
  const submit = async (click: () => Promise<unknown>) => {
    const response = page.waitForResponse((res) => {
      const request = res.request();
      return new URL(res.url()).pathname === "/plans" && request.method() === "POST" && !!request.headers()["next-action"];
    });
    await click();
    await response;
  };
  try {
    const aLogin = await A.auth.signInWithPassword({ email: emailA!, password: passwordA! });
    const bLogin = await B.auth.signInWithPassword({ email: emailB!, password: passwordB! });
    expect(aLogin.error === null && bLogin.error === null, "시험 계정 로그인 성공").toBe(true);
    expect(aLogin.data.user?.id !== bLogin.data.user?.id, "서로 다른 계정").toBe(true);
    for (const [db, user] of [[A, aLogin.data.user], [B, bLogin.data.user]] as const) {
      const result = await db.from("account_access").select("role,account_status").eq("user_id", user!.id).single();
      expect(result.error === null).toBe(true);
      expect(result.data).toEqual({ role: "student", account_status: "active" });
    }
    await page.goto("/login");
    await page.getByLabel("이메일", { exact: true }).fill(emailA!);
    await page.getByLabel("비밀번호", { exact: true }).fill(passwordA!);
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page.getByRole("heading", { name: "나의 알림장" })).toBeVisible({ timeout: 15000 });
    const date = await create.getByLabel("공부할 날짜").inputValue();
    const inserted = await B.from("study_plans").insert({ title: otherTitle, subject: "수학", minutes: 40, target_date: date }).select("id,title,subject,minutes,target_date,completed,archived_at,student_id").single();
    expect(inserted.error === null && !!inserted.data, "B 가상 계획 생성").toBe(true);
    bId = inserted.data!.id;
    const original = inserted.data!;
    snapshot = { title: original.title, subject: original.subject, minutes: original.minutes, target_date: original.target_date, completed: original.completed, archived_at: original.archived_at, student_id: original.student_id };
    await create.getByLabel("공부 내용").fill(ownTitle);
    await submit(() => create.getByRole("button", { name: "계획 추가", exact: true }).click());
    await expect(row).toHaveCount(1);

    for (const operation of ["complete", "archive", "edit"]) {
      await page.reload();
      await expect(row).toBeVisible();
      const form = row.locator(operation === "edit" ? "form.pilot-form" : "form.pilot-controls");
      if (operation === "edit") {
        await row.getByText("수정", { exact: true }).click();
        await form.getByLabel("공부 내용").fill(`${marker} 변조`);
      }
      if (operation === "archive") await form.getByRole("button", { name: "삭제", exact: true }).click();
      // Change the submitted identifier after UI state changes; do not change React props.
      await form.locator('input[name="id"]').evaluate((node, value) => { (node as HTMLInputElement).value = value; }, bId!);
      const button = operation === "edit" ? form.getByRole("button", { name: "수정 내용 저장", exact: true })
        : operation === "archive" ? form.getByRole("button", { name: "목록에서 삭제 확인", exact: true })
          : form.getByRole("button", { name: `${ownTitle} 완료 표시`, exact: true });
      await submit(() => button.click());
      await expect(form.getByRole("status")).toContainText(operation === "edit" ? "저장하지 못했습니다" : "변경하지 못했습니다");
      await expect(form.locator(".pilot-success")).toHaveCount(0);
      await assertBUnchanged();
    }

    await page.reload();
    await create.getByLabel("공부 내용").fill(invalidTitle);
    await create.getByLabel("예상 시간 (분, 선택)").fill("0");
    await create.locator("form").evaluate((node) => {
      (node as HTMLFormElement).noValidate = true;
      node.querySelector('[name="minutes"]')!.removeAttribute("min");
    });
    await submit(() => create.getByRole("button", { name: "계획 추가", exact: true }).click());
    await expect(create.getByRole("status")).toContainText("1~1440분의 정수");
    await expect(create.locator(".pilot-success")).toHaveCount(0);
    const invalidRows = await A.from("study_plans").select("id").eq("title", invalidTitle);
    expect(invalidRows.error === null).toBe(true); expect(invalidRows.data).toEqual([]);

    await create.getByLabel("공부 내용").fill(unauthTitle);
    await create.getByLabel("예상 시간 (분, 선택)").fill("40");
    await context.clearCookies();
    await submit(() => create.getByRole("button", { name: "계획 추가", exact: true }).click());
    await expect(create.getByRole("status")).toContainText("계획을 저장하지 못했습니다. 로그인과 연결 상태를 확인해주세요.");
    await expect(create.locator(".pilot-success")).toHaveCount(0);
    const unauthRows = await A.from("study_plans").select("id").eq("title", unauthTitle);
    expect(unauthRows.error === null).toBe(true); expect(unauthRows.data).toEqual([]);
    await assertBUnchanged();
  } finally {
    // Archive only records uniquely named by this test, even after an assertion fails.
    const cleanupFailures: string[] = [];
    for (const [db, titles] of [[A, [ownTitle, invalidTitle, unauthTitle, `${marker} 변조`]], [B, [otherTitle, `${marker} 변조`]]] as const) {
      try {
        const result = await db.from("study_plans").update({ archived_at: new Date().toISOString() }).in("title", [...titles]).select("id");
        if (result.error) cleanupFailures.push("가상 기록 보관 실패");
      } catch { cleanupFailures.push("가상 기록 보관 요청 실패"); }
      try {
        const result = await db.auth.signOut({ scope: "local" });
        if (result.error) cleanupFailures.push("시험 세션 로그아웃 실패");
      } catch { cleanupFailures.push("시험 세션 로그아웃 요청 실패"); }
    }
    await context.clearCookies();
    expect(cleanupFailures).toEqual([]);
  }
});
