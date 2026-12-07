import { expect, test } from "@playwright/test";

// Auth inputs and session cookies must not be captured in debugging artifacts.
test.use({ trace: "off", screenshot: "off", video: "off" });

// Dedicated fake accounts only. Secrets must never be committed or sent in chat.
test("실제 DB: 계획 저장, 수정, 재로그인 유지, 학생 분리, 보관", async ({ page }) => {
  test.setTimeout(90000);
  const emailA = process.env.RLS_TEST_A_EMAIL;
  const passwordA = process.env.RLS_TEST_A_PASSWORD;
  const emailB = process.env.RLS_TEST_B_EMAIL;
  const passwordB = process.env.RLS_TEST_B_PASSWORD;
  test.skip(!emailA || !passwordA || !emailB || !passwordB, "미실행: 가상 학생 A/B 인증 환경 변수가 필요합니다.");
  const title = `가상 브라우저 검사 ${Date.now()}`;
  const loginAs = async (email: string, password: string) => {
    await page.goto("/login");
    await page.getByLabel("이메일", { exact: true }).fill(email);
    await page.getByLabel("비밀번호", { exact: true }).fill(password);
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page.getByRole("heading", { name: "나의 알림장" })).toBeVisible({ timeout: 15000 });
  };
  await loginAs(emailA!, passwordA!);
  const create = page.locator("section").filter({ has: page.getByRole("heading", { name: "알림장에 적기", exact: true }) });
  await create.getByLabel("공부 내용").fill(title);
  await create.getByLabel("예상 시간 (분, 선택)").fill("40");
  await create.getByRole("button", { name: "계획 추가" }).click();
  const row = page.locator(".notebook-day ul > li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(row).toBeVisible({ timeout: 15000 });
  await row.getByText("수정", { exact: true }).click();
  await row.getByLabel("예상 시간 (분, 선택)").fill("20");
  await row.getByRole("button", { name: "수정 내용 저장" }).click();
  await expect(row.getByText(/예상 20분/)).toBeVisible();
  // 학원 등 타이머 밖 시간을 직접 적으면 실제 시간에 더해진다(타이머 0분 + 25분).
  await row.getByRole("spinbutton", { name: `${title} 걸린 시간(분)` }).fill("25");
  await row.locator("form.spent-form").getByRole("button", { name: "저장", exact: true }).click();
  await expect(row.locator(".spent-form [role=status]")).toHaveText("걸린 시간을 저장했어요.", { timeout: 15000 });
  await page.reload();
  await expect(row.getByText("실제 25분", { exact: true })).toBeVisible();
  // 운영처럼 서버가 느려도(3초 지연) 누르는 즉시 완료 모습이 보여야 한다.
  await page.route("**/plans*", async route => { if (route.request().method() === "POST") await new Promise(resolve => setTimeout(resolve, 3000)); await route.continue(); });
  await row.getByRole("button", { name: `${title} 완료 표시`, exact: true }).click();
  await expect(row.getByRole("button", { name: `${title} 완료 취소`, exact: true })).toBeVisible({ timeout: 1000 });
  // Wait for the server-confirmed state before interrupting the page with reload.
  await expect(row.getByRole("button", { name: `${title} 완료 취소`, exact: true })).toBeEnabled({ timeout: 15000 });
  await page.unrouteAll({ behavior: "wait" });
  await page.reload();
  await expect(row.getByRole("button", { name: `${title} 완료 취소`, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await loginAs(emailB!, passwordB!);
  await expect(page.getByRole("heading", { name: title, exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await loginAs(emailA!, passwordA!);
  await expect(row.getByRole("button", { name: `${title} 완료 취소`, exact: true })).toBeVisible();
  await row.getByRole("button", { name: `${title} 완료 취소`, exact: true }).click();
  await expect(row.getByRole("button", { name: `${title} 완료 표시`, exact: true })).toBeVisible({ timeout: 15000 });
  await row.getByRole("button", { name: "삭제", exact: true }).click();
  await row.getByRole("button", { name: "목록에서 삭제 확인", exact: true }).click();
  await expect(row).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
});
