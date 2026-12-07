import { expect, test } from "@playwright/test";

test.use({ trace: "off", screenshot: "off", video: "off" });

test("인증 링크: 잘못된 매개변수와 가짜 토큰은 보호 화면을 열지 못한다", async ({ page }) => {
  test.setTimeout(60000);
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "인증 연결 설정 없음: 가입 화면 안내 링크와 인증 링크 검사는 미실행");
  for (const query of ["", "?type=recovery", "?type=admin&token_hash=synthetic", "?type=recovery&token_hash=not-a-real-token&next=https://example.invalid"]) {
    await page.goto(`/auth/confirm${query}`);
    await expect(page).toHaveURL(/\/auth\/link-error$/);
    await expect(page.getByRole("heading", { name: "링크를 확인할 수 없습니다" })).toBeVisible();
  }
  await page.goto("/plans");
  await expect(page).toHaveURL(/\/login$/);
});
