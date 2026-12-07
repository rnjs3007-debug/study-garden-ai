import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";

test("처음 온 학생의 계획·가입·로그인·복구 이동과 320px 화면", async ({ page }, testInfo) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "미실행: 인증 화면 서비스 설정이 필요합니다.");
  await page.setViewportSize({ width: 320, height: 760 });
  const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.goto("/");
  const start = page.getByRole("link", { name: "내 공부 계획 시작하기" });
  await expect(start).toHaveAttribute("href", "/plans");
  await expect(page.getByRole("link", { name: "가입 없이 체험하기" })).toHaveAttribute("href", "#plans");
  await noOverflow();
  await mkdir("artifacts/ui", { recursive: true });
  // Public landing page only: no credentials or authenticated content.
  await page.screenshot({ path: `artifacts/ui/student-flow-${testInfo.project.name}.png`, fullPage: true });
  await start.click();
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await noOverflow();
  await page.getByRole("link", { name: "처음이라면 회원가입", exact: true }).click();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(page.getByRole("button", { name: "가입 확인 메일 받기", exact: true })).toBeVisible();
  await noOverflow();
  await page.getByRole("navigation", { name: "계정 메뉴" }).getByRole("link", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "비밀번호를 잊었나요?", exact: true }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.getByRole("button", { name: "비밀번호 재설정 메일 받기", exact: true })).toBeVisible();
  await noOverflow();
  await page.getByRole("navigation", { name: "계정 메뉴" }).getByRole("link", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});
