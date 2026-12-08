import { test, expect } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";

test("가상 정원 정적 시각 검사: 작은 화면 가로 넘침과 무음 안내", async ({ page }, info) => {
  test.skip(!existsSync("artifacts/ui/garden-preview.html"), "미실행: GENERATE_UI_PREVIEW=1 단위 렌더 자료 필요");
  // Static synthetic visual fixture only, NOT live server actions or authenticated E2E.
  await page.setContent(await readFile("artifacts/ui/garden-preview.html", "utf8"));
  await expect(page.getByRole("heading", { name: "나의 공부정원" })).toBeVisible();
  await expect(page.getByText("무음 모드 · 소리 없이 편안하게")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await mkdir("artifacts/ui", { recursive: true });
  await page.locator(".library-scene").screenshot({ path: `artifacts/ui/library-${info.project.name}.png` });
  await page.screenshot({ path: `artifacts/ui/garden-${info.project.name}.png`, fullPage: true });
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("사용법 버튼은 학생 화면 스타일에 덮이지 않고 글자가 보인다", async ({ page }) => {
  await page.setContent(`<main class="pilot-shell"><details class="help-fab"><summary>사용법</summary><div class="help-panel"><p>설명</p></div></details></main>`);
  // 빌드된 실제 스타일 전체를 넣고, 학생 화면 공통 summary 스타일에 덮이지 않는지 본다.
  const { readdirSync } = await import("node:fs");
  for (const file of readdirSync(".next/static/css").filter(name => name.endsWith(".css"))) await page.addStyleTag({ path: `.next/static/css/${file}` });
  const style = await page.locator(".help-fab > summary").evaluate(node => { const s = getComputedStyle(node); return { color: s.color, padding: s.paddingLeft, width: node.getBoundingClientRect().width }; });
  expect(style.color).toBe("rgb(255, 255, 255)");
  expect(style.padding).toBe("16px");
  expect(style.width).toBeGreaterThan(60);
});

for (const flowers of [23, 600]) {
  test(`언덕 화단 정적 검사: 꽃 ${flowers}송이`, async ({ page }, info) => {
    const file = `artifacts/ui/garden-hills-${flowers}.html`;
    test.skip(!existsSync(file), "미실행: GENERATE_UI_PREVIEW=1 단위 렌더 자료 필요");
    const html = await readFile(file, "utf8");
    // 태블릿 조건을 흉내 내 CPU를 4배 느리게 한 상태에서 그리는 시간을 잰다(참고 기록, 기준 200ms).
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const started = Date.now();
    await page.setContent(html);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const ms = Date.now() - started;
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    info.annotations.push({ type: "render-ms", description: `${info.project.name} ${flowers}송이 CPU×4: ${ms}ms` });
    console.log(`[render] ${info.project.name} ${flowers}송이 CPU×4: ${ms}ms`);
    const scene = page.locator(".hills-scene");
    await expect(scene).toBeVisible();
    await expect(scene).toHaveAttribute("aria-label", new RegExp(`꽃 ${flowers}송이`));
    await expect(page.getByText(`${Math.floor(flowers / 15) + 2} · 15송이를 채우면 열려요`, { exact: false })).toHaveCount(1);
    expect(await page.locator(".garden-plant").innerText()).not.toMatch(/\+\d/);
    expect(await page.locator(".hills-plot").count()).toBe(1);
    // 큰 화분은 없다.
    expect(await page.locator(".garden-plant-art").count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await mkdir("artifacts/ui", { recursive: true });
    await page.locator(".garden-plant").screenshot({ path: `artifacts/ui/hills-${flowers}-${info.project.name}.png` });
  });
}
