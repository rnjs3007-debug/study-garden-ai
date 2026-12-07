import { expect, test } from "@playwright/test";

// 쉼터는 로그인·DB 없이 동작해야 하며, 걱정 글은 어디에도 보내거나 저장하지 않는다.
test("쉼터: 세 기능 전환, 상담 안내 항상 표시, 걱정 글은 전송·저장 없음", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /쉼터/ })).toHaveAttribute("href", "/rest");
  await page.goto("/rest");
  await expect(page.getByRole("heading", { name: "🌿 쉼터" })).toBeVisible();
  // 로그인 안 한 방문자에게는 학생 메뉴가 없다.
  await expect(page.getByRole("navigation", { name: "학생 메뉴" })).toHaveCount(0);
  const help = page.getByRole("complementary", { name: "혼자 힘들 때는 이야기해요" });
  for (const tab of ["1분 숨 고르기", "응원 카드 뽑기", "걱정 날려보내기"]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
    await expect(help).toBeVisible();
    await expect(help.getByRole("link", { name: "109" })).toHaveAttribute("href", "tel:109");
    await expect(help.getByText(/청소년상담 1388/)).toBeVisible();
    await expect(help.getByText(/Wee클래스/)).toBeVisible();
  }

  await page.getByRole("tab", { name: "1분 숨 고르기" }).click();
  await page.getByRole("button", { name: "시작", exact: true }).click();
  await expect(page.getByText("천천히 들이쉬어요")).toBeVisible();
  await expect(page.getByText("천천히 내쉬어요")).toBeVisible({ timeout: 6000 });
  await page.getByRole("button", { name: "그만하기" }).click();

  await page.getByRole("tab", { name: "응원 카드 뽑기" }).click();
  await page.getByRole("button", { name: "시험", exact: true }).click();
  await expect(page.locator(".rest-card figcaption")).toHaveText("시험이 걱정될 때");
  const before = await page.locator(".rest-card blockquote").textContent();
  await page.getByRole("button", { name: "다른 카드 뽑기" }).click();
  await expect(page.locator(".rest-card blockquote")).not.toHaveText(before ?? "");

  await page.getByRole("tab", { name: "걱정 날려보내기" }).click();
  await page.getByRole("button", { name: /날려보내기/ }).click();
  await expect(page.locator(".rest-worry").getByRole("alert")).toHaveText("먼저 마음에 걸리는 걸 적어봐요.");
  const requests: string[] = [];
  page.on("request", request => requests.push(`${request.method()} ${request.url()}`));
  const secret = "가상 걱정 검사 문장";
  await page.getByLabel("마음에 걸리는 걸 적어봐요").fill(secret);
  await page.getByRole("button", { name: /날려보내기/ }).click();
  await expect(page.getByLabel("마음에 걸리는 걸 적어봐요")).toHaveValue("");
  await expect(page.getByRole("status").filter({ hasText: "멀리 날아갔어요" })).toBeVisible();
  await page.waitForTimeout(2500);
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  await expect(page.getByText(secret)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("쉼터: 동작 줄이기 설정이면 움직임이 멈춘다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/rest?mode=cards");
  await page.getByRole("button", { name: "다른 카드 뽑기" }).click();
  await page.getByRole("tab", { name: "1분 숨 고르기" }).click();
  await page.getByRole("button", { name: "시작", exact: true }).click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.locator(".rest-petals").evaluate(node => getComputedStyle(node).transitionDuration)).toBe("0s");
});

test("쉼터: 꽃잎 6장이 서로 다른 방향으로 펼쳐지고, 선택한 버튼 글자가 보인다", async ({ page }) => {
  await page.goto("/rest");
  const angles = await page.locator(".rest-petal").evaluateAll(nodes => nodes.map(node => { const box = (node as SVGGraphicsElement).getBoundingClientRect(); return `${Math.round(box.x)},${Math.round(box.y)}`; }));
  expect(new Set(angles).size).toBe(6);
  await page.getByRole("tab", { name: "응원 카드 뽑기" }).click();
  const chip = page.getByRole("button", { name: "지칠 때", exact: true });
  await chip.click();
  await chip.hover();
  const colors = await chip.evaluate(node => { const s = getComputedStyle(node); return [s.color, s.backgroundColor]; });
  expect(colors[0]).not.toBe(colors[1]);
  expect(colors[1]).not.toBe("rgb(40, 78, 56)");
});
