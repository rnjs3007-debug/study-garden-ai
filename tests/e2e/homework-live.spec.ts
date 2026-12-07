import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Credentials and session cookies are not recorded as debug artifacts.
test.use({ trace: "off", screenshot: "off", video: "off" });

test("실제 DB: 이메일 등록 자동 연결·숙제 완료·선생님 피드백·완료 취소", async ({ browser }, info) => {
  test.setTimeout(150000);
  const studentEmail = process.env.RLS_TEST_A_EMAIL;
  const studentPassword = process.env.RLS_TEST_A_PASSWORD;
  const teacherEmail = process.env.TEACHER_TEST_EMAIL;
  const teacherPassword = process.env.TEACHER_TEST_PASSWORD;
  test.skip(!studentEmail || !studentPassword || !teacherEmail || !teacherPassword,
    "미실행: 전용 학생 A 및 TEACHER_TEST 이메일/비밀번호 설정이 필요합니다.");
  expect(studentEmail !== teacherEmail, "학생과 선생님은 서로 다른 계정이어야 합니다.").toBe(true);

  const contextOptions = {
    baseURL: info.project.use.baseURL,
    viewport: info.project.use.viewport,
    userAgent: info.project.use.userAgent,
    isMobile: info.project.use.isMobile,
    hasTouch: info.project.use.hasTouch,
  };
  const studentContext = await browser.newContext(contextOptions);
  const teacherContext = await browser.newContext(contextOptions);
  studentContext.setDefaultTimeout(10000);
  teacherContext.setDefaultTimeout(10000);
  studentContext.setDefaultNavigationTimeout(20000);
  teacherContext.setDefaultNavigationTimeout(20000);
  const student = await studentContext.newPage();
  const teacher = await teacherContext.newPage();
  const suffix = `${Date.now()}-${info.project.name.startsWith("mobile") ? "M" : "D"}`;
  const teacherLabel = `가상 검증 선생님 ${suffix}`;
  const studentLabel = `가상 검증 학생 ${suffix}`;
  const title = `가상 숙제 검사 ${suffix}`;
  const feedback = `가상 피드백 확인 ${suffix}`;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  test.skip(!url || !key, "미실행: Supabase 시험 설정이 필요합니다.");
  const studentDb = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  const teacherDb = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
  let homeworkAttempted = false;

  const login = async (page: Page, email: string, password: string, role: "student" | "teacher") => {
    await page.goto("/login");
    await page.getByLabel("이메일", { exact: true }).fill(email);
    await page.getByLabel("비밀번호", { exact: true }).fill(password);
    await page.getByRole("button", { name: "로그인", exact: true }).click();
    await expect(page.getByRole("heading", { name: role === "teacher" ? "선생님 숙제 알림장" : "나의 알림장", exact: true }),
      `${role} 역할의 로그인 화면을 확인해야 합니다. 시험 계정 역할을 확인하세요.`).toBeVisible({ timeout: 15000 });
  };
  const studentItem = () => student.locator(".pilot-plans > li").filter({ has: student.getByRole("heading", { name: title, exact: true }) });
  const teacherItem = () => teacher.locator(".pilot-plans > li").filter({ has: teacher.getByRole("heading", { name: title, exact: true }) });
  try {
    await login(student, studentEmail!, studentPassword!, "student");
    await login(teacher, teacherEmail!, teacherPassword!, "teacher");
    await student.goto("/homework");
    await expect(student.getByRole("heading", { name: "선생님 숙제", exact: true })).toBeVisible();
    await expect(student.getByRole("button", { name: "연결 코드 발급", exact: true })).toHaveCount(0);
    await expect(teacher.getByLabel("학생 연결 코드", { exact: true })).toHaveCount(0);
    // Read-only lookups identify this exact teacher/student pair without changing an existing relationship.
    const studentAuth = await studentDb.auth.signInWithPassword({ email: studentEmail!, password: studentPassword! });
    const teacherAuth = await teacherDb.auth.signInWithPassword({ email: teacherEmail!, password: teacherPassword! });
    expect(Boolean(studentAuth.error || teacherAuth.error)).toBe(false);
    const studentId = studentAuth.data.user?.id;
    const teacherId = teacherAuth.data.user?.id;
    expect(Boolean(studentId && teacherId)).toBe(true);
    await teacher.getByLabel("학생 이메일", { exact: true }).fill(studentEmail!);
    await teacher.getByLabel("학생 이름", { exact: true }).fill(studentLabel);
    await teacher.getByLabel("선생님 이름", { exact: true }).fill(teacherLabel);
    await teacher.getByRole("button", { name: "학생 등록", exact: true }).click();
    await expect(teacher.getByText("학생을 등록했습니다. 바로 숙제를 등록할 수 있습니다.", { exact: true })).toBeVisible();
    await teacher.reload();
    await student.reload();
    const linked = await studentDb.from("homework_links").select("id,status").eq("student_id", studentId!).eq("teacher_id", teacherId!).eq("status", "active").single();
    expect(Boolean(linked.error)).toBe(false);
    expect(Boolean(linked.data?.id)).toBe(true);
    const assign = teacher.locator("section").filter({ has: teacher.getByRole("heading", { name: "새 숙제 안내", exact: true }) });
    await assign.getByRole("combobox", { name: "학생", exact: true }).selectOption(linked.data!.id);
    await assign.getByLabel("숙제 제목", { exact: true }).fill(title);
    await assign.getByLabel("상세 안내", { exact: true }).fill("개발 검증용 가상 숙제입니다. 실제 학생의 수업 내용이 아닙니다.");
    homeworkAttempted = true;
    await assign.getByRole("button", { name: "숙제 등록", exact: true }).click();
    await expect(teacherItem()).toBeVisible();
    await student.reload();
    await expect(studentItem()).toBeVisible();
    // 선생님 숙제는 학생 알림장(📌)·정원 오늘 할 일·메인에도 함께 보이고, 그 자리에서 체크할 수 있다.
    await student.goto("/plans");
    const notebookItem = student.locator(".notebook-teacher").filter({ has: student.getByRole("heading", { name: title, exact: true }) });
    await expect(notebookItem.getByText("📌선생님", { exact: true })).toBeVisible();
    await notebookItem.getByRole("button", { name: `${title} 완료 표시`, exact: true }).click();
    await expect(notebookItem.getByRole("button", { name: `${title} 완료 취소`, exact: true })).toBeVisible({ timeout: 15000 });
    // 체크는 즉시 보이지만 저장은 뒤에서 끝난다. 저장이 끝난(버튼이 다시 눌리는) 뒤에 다른 화면으로 간다.
    await expect(notebookItem.getByRole("button", { name: `${title} 완료 취소`, exact: true })).toBeEnabled({ timeout: 15000 });
    // 선생님 '날짜별 공부 기록'(오늘): 본인이 낸 숙제의 제목과 완료 여부, 개수 요약, 공부 시간 합계가 보인다.
    await teacher.goto("/teacher");
    const day = teacher.locator("section.teacher-day");
    await expect(day.getByRole("heading", { name: "날짜별 공부 기록", exact: true })).toBeVisible();
    const dayItem = day.locator(".teacher-day-homework li").filter({ hasText: title });
    await expect(dayItem).toHaveAttribute("data-done", "true");
    await expect(dayItem).toContainText("완료");
    const dayRow = day.locator(".teacher-day-list > li").filter({ hasText: title });
    await expect(dayRow).toContainText(/공부 \d+(시간 \d+)?분/);
    await expect(dayRow).toContainText(/숙제 \d+ \/ \d+ 완료/);
    await expect(day).not.toContainText("개발 검증용 가상 숙제입니다");
    // 연결 전 날짜는 값 없이 안내만 보인다.
    await teacher.goto("/teacher?date=2000-01-01");
    await expect(teacher.locator("section.teacher-day")).toContainText("그 전 날짜 기록은 볼 수 없어요.");
    await expect(teacher.locator("section.teacher-day")).not.toContainText("공부 0분");
    await teacher.goto("/teacher");
    await student.goto("/garden");
    const gardenItem = student.locator(".garden-today li").filter({ hasText: title });
    await expect(gardenItem.getByText("📌선생님", { exact: true })).toBeVisible();
    // 서버가 느려도(3초 지연) 체크 해제가 즉시 보이고, 저장이 끝난 뒤에도 그대로 유지된다.
    await student.route("**/garden*", async route => { if (route.request().method() === "POST") await new Promise(resolve => setTimeout(resolve, 3000)); await route.continue(); });
    await gardenItem.getByRole("button", { name: `${title} 완료 취소`, exact: true }).click();
    await expect(gardenItem.getByRole("button", { name: `${title} 완료 표시`, exact: true })).toBeVisible({ timeout: 1000 });
    await expect(gardenItem.getByRole("button", { name: `${title} 완료 표시`, exact: true })).toBeEnabled({ timeout: 15000 });
    await student.unrouteAll({ behavior: "wait" });
    await student.reload();
    await expect(gardenItem.getByRole("button", { name: `${title} 완료 표시`, exact: true })).toBeVisible();
    await student.goto("/");
    await expect(student.locator(".garden-today li").filter({ hasText: title })).toBeVisible();
    await expect(student.getByText("체험용 화면이에요", { exact: false })).toHaveCount(0);
    await student.goto("/homework");
    await expect(studentItem()).toBeVisible();
    await studentItem().getByRole("combobox", { name: "공부 상태", exact: true }).selectOption("read");
    await studentItem().getByRole("button", { name: "내 숙제 상태 저장", exact: true }).click();
    await expect(studentItem().getByText("안내 확인: 읽음 · 수행: 미완료", { exact: true })).toBeVisible();
    await studentItem().getByRole("combobox", { name: "공부 상태", exact: true }).selectOption("complete");
    await studentItem().getByRole("button", { name: "내 숙제 상태 저장", exact: true }).click();
    await expect(studentItem().locator(".tag")).toHaveText("숙제 완료 · 선생님 확인 전");
    await student.reload();
    await expect(studentItem().locator(".tag")).toHaveText("숙제 완료 · 선생님 확인 전");

    await teacher.reload();
    await expect(teacherItem().getByText("안내 확인: 읽음 · 수행: 완료", { exact: true })).toBeVisible();
    await teacherItem().getByText("숙제 확인·피드백", { exact: true }).click();
    await teacherItem().getByLabel("피드백", { exact: true }).fill(feedback);
    await teacherItem().getByRole("button", { name: "선생님 확인 저장", exact: true }).click();
    await expect(teacherItem().locator(".tag")).toHaveText("선생님 확인 완료");
    await teacher.reload();
    await expect(teacherItem().locator("aside").getByText(feedback, { exact: true })).toBeVisible();
    await student.reload();
    await expect(studentItem().locator(".tag")).toHaveText("선생님 확인 완료");
    await expect(studentItem().getByText(feedback, { exact: true })).toBeVisible();
    await studentItem().getByRole("combobox", { name: "공부 상태", exact: true }).selectOption("undo");
    await studentItem().getByRole("button", { name: "내 숙제 상태 저장", exact: true }).click();
    await expect(studentItem().getByText("이전 완료 상태에 대한 피드백 · 재확인 필요", { exact: true })).toBeVisible();
    await expect(studentItem().locator(".tag")).toHaveText("안내 확인 · 공부 중");
    await teacher.reload();
    await expect(teacherItem().getByText("이전 완료 상태에 대한 피드백 · 재확인 필요", { exact: true })).toBeVisible();
    expect(await student.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    try {
      // Keep the user's existing teacher/student relationship. Archive only this unique test homework.
      if (homeworkAttempted) {
        await teacher.reload();
        if (await teacherItem().count() === 1) {
          await teacherItem().getByText("숙제 보관", { exact: true }).click();
          await teacherItem().getByRole("button", { name: "이 숙제 보관", exact: true }).click();
          await expect(teacherItem().getByText(/보기만 가능/)).toBeVisible();
        }
      }
    } finally {
      await studentContext.close();
      await teacherContext.close();
      await studentDb.auth.signOut({ scope: "local" });
      await teacherDb.auth.signOut({ scope: "local" });
    }
  }
});
