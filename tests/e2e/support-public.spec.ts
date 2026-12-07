import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
test("가입 전 운영 안내를 읽고 삭제 요청 및 로그인 도움으로 이동한다", async ({ page }, testInfo) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "인증 연결 설정 없음: 가입 화면 안내 링크와 인증 링크 검사는 미실행");
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/signup");
  await page.getByRole("link", { name: "시험 운영·계정 삭제 안내", exact: true }).click();
  await expect(page).toHaveURL(/\/guide$/);
  await expect(page.getByRole("heading", { name: "시험 운영·계정 삭제 안내" })).toBeVisible();
  await expect(page.getByText("운영을 종료하면 미리 안내한 종료일 이후 7일 이내", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await mkdir("artifacts/ui", { recursive: true });
  await page.screenshot({ path: `artifacts/ui/guide-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("link", { name: "내 비공개 문의에서 삭제 요청하기" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/guide");
  await page.getByRole("link", { name: "로그인 도움 안내", exact: true }).click();
  await expect(page.getByRole("link", { name: "비밀번호 찾기", exact: true })).toBeVisible();
});
test("비로그인 도움은 공개하고 학생/관리자 문의는 로그인으로 보호한다", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/help");
  await expect(page.getByRole("heading", { name: "로그인이 안 되나요?" })).toBeVisible();
  await expect(page.getByText("담당 선생님에게 평소 사용하던 연락 방법", { exact: false })).toBeVisible();
  await mkdir("artifacts/ui", { recursive: true });
  await page.screenshot({ path: `artifacts/ui/support-help-${testInfo.project.name}.png`, fullPage: true });
  await page.getByRole("link", { name: "비밀번호 찾기", exact: true }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "인증 연결 설정 없음: 보호 경로 검사는 미실행");
  for (const route of ["/support", "/admin/support"]) {
    const response = await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await expect(page.getByRole("link", { name: "로그인이 안 되나요?" })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
