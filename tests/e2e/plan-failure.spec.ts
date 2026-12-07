import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

// Credentials, cookies, and session state must not enter debug artifacts.
test.use({ trace: "off", screenshot: "off", video: "off" });

test("실제 DB: 서버 액션 요청 중단 후 입력 유지와 저장 재시도", async ({ page }) => {
  test.setTimeout(90000);
  const email = process.env.RLS_TEST_A_EMAIL;
  const password = process.env.RLS_TEST_A_PASSWORD;
  test.skip(!email || !password, "미실행: 가상 학생 A 인증 환경 변수가 필요합니다.");
  const title = `가상 저장 실패 검사 ${randomUUID()}`;
  let pageErrors = 0;
  page.on("pageerror", () => { pageErrors += 1; });
  await page.goto("/login");
  await page.getByLabel("이메일", { exact: true }).fill(email!);
  await page.getByLabel("비밀번호", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("heading", { name: "나의 알림장" })).toBeVisible({ timeout: 15000 });

  const create = page.locator("section").filter({ has: page.getByRole("heading", { name: "알림장에 적기", exact: true }) });
  const row = page.locator(".notebook-day ul > li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  const date = await create.getByLabel("공부할 날짜").inputValue();
  await create.getByLabel("공부 내용").fill(title);
  await create.locator('input[name="subject"]').fill("영어");
  await create.getByLabel("예상 시간 (분, 선택)").fill("45");
  await create.getByLabel("공부할 날짜").fill(date);

  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let intercepted = 0;
  let actionRequests = 0;
  const routePattern = "**/plans*";
  await page.route(routePattern, async (route) => {
    const request = route.request();
    if (new URL(request.url()).pathname !== "/plans" || request.method() !== "POST" || !request.headers()["next-action"]) {
      await route.continue();
      return;
    }
    actionRequests += 1;
    if (intercepted > 0) {
      await route.continue();
      return;
    }
    intercepted += 1;
    await gate;
    // Browser -> Next.js transport failure; this does not simulate a DB outage.
    await route.abort("internetdisconnected");
  });
  try {
    await create.getByRole("button", { name: "계획 추가", exact: true }).click();
    await expect.poll(() => intercepted).toBe(1);
    await expect(create.getByRole("button", { name: "저장 중…", exact: true })).toBeDisabled();
    expect(actionRequests).toBe(1);
    release();
    await expect(create.getByRole("status")).toContainText("저장 결과를 확인하지 못했습니다");
    await expect(create.getByLabel("공부 내용")).toHaveValue(title);
    await expect(create.locator('input[name="subject"]')).toHaveValue("영어");
    await expect(create.getByLabel("예상 시간 (분, 선택)")).toHaveValue("45");
    await expect(create.getByLabel("공부할 날짜")).toHaveValue(date);
    await expect(create.getByRole("button", { name: "계획 추가", exact: true })).toBeEnabled();
    await expect(create.locator(".pilot-success")).toHaveCount(0);
    await expect(row).toHaveCount(0);
    expect(pageErrors).toBe(0);

    await page.unroute(routePattern);
    await create.getByRole("button", { name: "계획 추가", exact: true }).click();
    await expect(row).toHaveCount(1, { timeout: 15000 });
    await expect(row.getByText(/예상 45분/)).toBeVisible();
    await page.reload();
    await expect(row).toHaveCount(1);
    expect(pageErrors).toBe(0);
  } finally {
    release();
    await page.unroute(routePattern);
    // A successful retry may precede a later assertion failure: still archive it.
    await page.goto("/plans");
    await expect(page.getByRole("heading", { name: "나의 알림장" })).toBeVisible();
    const count = await row.count();
    for (let index = 0; index < count; index += 1) {
      const first = row.first();
      await first.getByRole("button", { name: "삭제", exact: true }).click();
      await first.getByRole("button", { name: "목록에서 삭제 확인", exact: true }).click();
      await expect(row).toHaveCount(count - index - 1);
    }
    await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  }
});
