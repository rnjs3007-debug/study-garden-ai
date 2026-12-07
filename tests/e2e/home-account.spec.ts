import { expect, test } from "@playwright/test";
test.use({ trace: "off", screenshot: "off", video: "off" });
test("학생 로그인과 로그아웃 후 홈 계정 메뉴가 현재 상태를 반영한다", async ({ page }) => {
  test.setTimeout(60000);
  const email = process.env.RLS_TEST_A_EMAIL;
  const password = process.env.RLS_TEST_A_PASSWORD;
  test.skip(!email || !password, "가상 학생 A 로그인 환경 미설정");
  await page.setViewportSize({ width: 320, height: 760 });
  try {
    let response = await page.goto("/");
    const menu = page.getByRole("navigation", { name: "홈 계정 메뉴" });
    await expect(menu.getByRole("link", { name: "로그인", exact: true })).toBeVisible();
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await menu.getByRole("link", { name: "로그인", exact: true }).click();
    await page.getByLabel("이메일", { exact: true }).fill(email!);
    await page.getByLabel("비밀번호", { exact: true }).fill(password!);
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page.getByRole("heading", { name: "나의 알림장" })).toBeVisible({ timeout: 15000 });
    response = await page.goto("/");
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await expect(menu.getByRole("link", { name: "내 알림장", exact: true })).toHaveAttribute("href", "/plans");
    await expect(page.locator(".student-home").getByRole("link", { name: "🌿 쉼터", exact: true })).toHaveAttribute("href", "/rest");
    // 학생 상단 메뉴에도 쉼터가 있고, 쉼터 화면에서도 같은 메뉴가 보인다.
    await page.goto("/plans");
    const studentMenu = page.getByRole("navigation", { name: "학생 메뉴" });
    await expect(studentMenu.getByRole("link", { name: "쉼터", exact: true })).toHaveAttribute("href", "/rest");
    await studentMenu.getByRole("link", { name: "쉼터", exact: true }).click();
    await expect(page.getByRole("heading", { name: "🌿 쉼터" })).toBeVisible();
    await expect(studentMenu.getByRole("link", { name: "쉼터", exact: true })).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    response = await page.goto("/");
    await expect(menu.getByRole("link", { name: "내 문의", exact: true })).toHaveAttribute("href", "/support");
    await expect(menu.getByRole("link", { name: "문의 관리", exact: true })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "로그인", exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await menu.getByRole("button", { name: "로그아웃", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/");
    await expect(menu.getByRole("link", { name: "로그인", exact: true })).toBeVisible();
    await expect(menu.getByRole("link", { name: "내 문의", exact: true })).toHaveCount(0);
  } finally { await page.context().clearCookies(); }
});
