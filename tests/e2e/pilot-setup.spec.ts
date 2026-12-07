import { expect, test } from "@playwright/test";

test("DB 미연결 상태는 로그인 성공이나 저장 완료로 표시하지 않는다", async ({ page }) => {
  test.skip(Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY), "실제 프로젝트 연결 환경에서는 별도 인증 E2E를 실행한다.");
  await page.goto("/plans");
  await expect(page.getByRole("heading", { name: "로그인 서비스를 준비 중입니다" })).toBeVisible();
  await expect(page.getByRole("button", { name: "계획 추가" })).toHaveCount(0);
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "로그인 서비스를 준비 중입니다" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "이메일" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
