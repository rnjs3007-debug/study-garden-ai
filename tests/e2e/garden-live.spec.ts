import { expect, test } from "@playwright/test";
test.use({ trace: "off", screenshot: "off", video: "off" });
test("실제 DB: 정원 시작·일시정지·새로고침·재개·종료", async ({ page }) => {
  test.setTimeout(90000);
  const email = process.env.RLS_TEST_A_EMAIL;
  const password = process.env.RLS_TEST_A_PASSWORD;
  test.skip(!email || !password, "미실행: 가상 학생 A 환경변수가 필요합니다.");
  await page.goto("/login");
  await page.getByLabel("이메일", { exact: true }).fill(email!);
  await page.getByLabel("비밀번호", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("heading", { name: "나의 알림장" })).toBeVisible({ timeout: 15000 });
  await page.goto("/garden");
  const ready = page.getByRole("heading", { name: "나의 공부정원", exact: true });
  const unavailable = page.getByRole("heading", { name: "정원을 준비하고 있어요", exact: true });
  await expect(ready.or(unavailable)).toBeVisible();
  test.skip(await unavailable.isVisible(), "미실행: 정원 migration/저장소가 아직 준비되지 않았습니다. UI·실제 DB 흐름 통과가 아닙니다.");
  await expect(page.getByRole("heading", { name: "나의 공부정원", exact: true })).toBeVisible();
  // 쉼터 링크는 정원에 항상 보인다(쉬기 상태 안내 링크와 별도).
  await expect(page.getByRole("link", { name: "🌿 쉼터", exact: true })).toHaveAttribute("href", "/rest");
  // Never finish somebody's existing session; fail before mutation if fixture is in use.
  await expect(page.getByRole("button", { name: "공부 시작", exact: true })).toBeVisible();
  try {
    await page.getByRole("button", { name: "공부 시작", exact: true }).click();
    await expect(page.getByRole("button", { name: "잠깐 쉬기", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "잠깐 쉬기", exact: true }).click();
    await expect(page.getByRole("button", { name: "다시 집중", exact: true })).toBeEnabled();
    await expect(page.getByRole("link", { name: "쉬는 동안 숨 고르기 해볼까요? →" })).toHaveAttribute("href", "/rest");
    await page.reload();
    await expect(page.getByRole("button", { name: "다시 집중", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "다시 집중", exact: true }).click();
    await expect(page.getByRole("button", { name: "잠깐 쉬기", exact: true })).toBeEnabled();
    // 새로고침은 '페이지 닫기'가 아니다: 잠깐 멈췄다가 자동으로 이어진다.
    await page.reload();
    await page.waitForTimeout(3500);
    await page.reload();
    await expect(page.getByRole("button", { name: "잠깐 쉬기", exact: true })).toBeEnabled();
    // 사이트 안 다른 화면(상단 메뉴 '쉼터')으로 이동하면 자동 일시정지.
    await page.getByRole("navigation", { name: "학생 메뉴" }).getByRole("link", { name: "쉼터", exact: true }).click();
    await expect(page.getByRole("heading", { name: "🌿 쉼터" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "학생 메뉴" }).getByRole("link", { name: "쉼터", exact: true })).toHaveAttribute("aria-current", "page");
    const extra = await page.context().newPage();
    await extra.goto("/garden");
    await expect(extra.getByRole("button", { name: "다시 집중", exact: true })).toBeEnabled({ timeout: 10000 });
    // 정원 페이지를 닫아도 자동 일시정지(브라우저가 닫을 때 보내는 요청).
    await extra.getByRole("button", { name: "다시 집중", exact: true }).click();
    await expect(extra.getByRole("button", { name: "잠깐 쉬기", exact: true })).toBeEnabled();
    await extra.close({ runBeforeUnload: true });
    await expect(async () => {
      await page.goto("/garden");
      await expect(page.getByRole("button", { name: "다시 집중", exact: true })).toBeEnabled({ timeout: 2000 });
    }).toPass({ timeout: 15000 });
    await page.getByRole("button", { name: "다시 집중", exact: true }).click();
    await expect(page.getByRole("button", { name: "잠깐 쉬기", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "공부 마치고 저장", exact: true }).click();
    await expect(page.getByRole("button", { name: "공부 시작", exact: true })).toBeEnabled();
    await page.reload();
    await expect(page.getByRole("button", { name: "공부 시작", exact: true })).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  } finally {
    // A short synthetic session remains as an ended record; never physically deletes history.
    await page.goto("/garden");
    const finish = page.getByRole("button", { name: "공부 마치고 저장", exact: true });
    if (await finish.isVisible()) {
      await finish.click();
      await expect(page.getByRole("button", { name: "공부 시작", exact: true })).toBeEnabled();
    }

  }
});

test("실제 DB: 4시간을 채우면 자동으로 저장", async ({ page }) => {
  test.setTimeout(90000);
  const email = process.env.RLS_TEST_A_EMAIL;
  const password = process.env.RLS_TEST_A_PASSWORD;
  test.skip(!email || !password, "미실행: 가상 학생 A 환경변수가 필요합니다.");
  // 브라우저 시계만 앞으로 감는다. 서버는 실제 경과 시간(몇 초)만 저장하므로 테스트 기록은 짧게 남는다.
  await page.clock.install();
  await page.goto("/login");
  await page.getByLabel("이메일", { exact: true }).fill(email!);
  await page.getByLabel("비밀번호", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("heading", { name: "나의 알림장" })).toBeVisible({ timeout: 15000 });
  await page.goto("/garden");
  const ready = page.getByRole("heading", { name: "나의 공부정원", exact: true });
  const unavailable = page.getByRole("heading", { name: "정원을 준비하고 있어요", exact: true });
  await expect(ready.or(unavailable)).toBeVisible();
  test.skip(await unavailable.isVisible(), "미실행: 정원 migration/저장소가 아직 준비되지 않았습니다.");
  // 이미 진행 중인 세션이 있으면 건드리지 않고 실패한다.
  await expect(page.getByRole("button", { name: "공부 시작", exact: true })).toBeVisible();
  try {
    await page.getByRole("button", { name: "공부 시작", exact: true }).click();
    await expect(page.getByRole("button", { name: "잠깐 쉬기", exact: true })).toBeEnabled();
    await page.clock.fastForward("04:00:01");
    await expect(page.getByText("4시간을 채워서 자동으로 저장했어요.", { exact: false })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("button", { name: "공부 시작", exact: true })).toBeEnabled();
  } finally {
    await page.goto("/garden");
    const finish = page.getByRole("button", { name: "공부 마치고 저장", exact: true });
    if (await finish.isVisible()) {
      await finish.click();
      await expect(page.getByRole("button", { name: "공부 시작", exact: true })).toBeEnabled();
    }
  }
});
