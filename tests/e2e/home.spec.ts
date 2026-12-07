import { expect, test } from "@playwright/test";

test("계획 체험: 체크, 취소, 초기화, 새로고침", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("오늘의 작은 공부가");
  await page.getByRole("link", { name: "가입 없이 체험하기" }).click();
  const checks = page.getByRole("checkbox");
  await expect(checks).toHaveCount(3);
  await checks.nth(0).check();
  await expect(page.getByRole("status")).toContainText("33%");
  await checks.nth(1).check();
  await checks.nth(2).check();
  await expect(page.getByRole("progressbar", { name: "계획 완료율" })).toHaveAttribute("value", "100");
  await checks.nth(0).uncheck();
  await expect(page.getByRole("status")).toContainText("67%");
  await page.getByRole("button", { name: "체험 초기화" }).click();
  await expect(page.getByRole("status")).toContainText("0개 완료");
  await checks.nth(0).check();
  await page.reload();
  await expect(checks.nth(0)).not.toBeChecked();
  await expect(page.getByText("체험용 화면이에요", { exact: false })).toBeVisible();
  expect(errors).toEqual([]);
});

test("작은 화면에서도 가로 넘침 없이 키보드로 조작한다", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.screenshot({ path: testInfo.outputPath("home.png"), fullPage: true });
  await page.getByRole("checkbox").first().focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
