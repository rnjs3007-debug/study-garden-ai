import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { dayFocusLabel, dayHomeworkSummary, formatMonthDay, TeacherDay, type DayRow } from "../../src/components/teacher-day";

const base = { connected_on: "2026-12-01", visible: true } as const;

test("formats dates and homework counts", () => {
  expect(formatMonthDay("2026-12-08")).toBe("12월 8일");
  expect(dayHomeworkSummary({ homework_due: 3, homework_done: 2 })).toBe("숙제 2 / 3 완료");
  expect(dayHomeworkSummary({ homework_due: 0, homework_done: 0 })).toBe("마감 숙제 없음");
  expect(dayFocusLabel(0)).toBe("0분");
  expect(dayFocusLabel(45)).toBe("1분 미만");
  expect(dayFocusLabel(5400)).toBe("1시간 30분");
});

test("shows total time, homework count and each own homework with done state", () => {
  const rows: DayRow[] = [{ ...base, link_id: "1", student_label: "가상 학생", focus_seconds: "5400", homework_due: 3, homework_done: 2,
    homework: [{ id: "h1", title: "수학 익힘책", done: true }, { id: "h2", title: "영어 단어", done: false }, { id: "h3", title: "독서", done: true }] }];
  const html = renderToStaticMarkup(TeacherDay({ date: "2026-12-07", today: "2026-12-08", rows, failed: false }));
  expect(html).toContain("12월 7일 기록");
  expect(html).toContain("공부 1시간 30분");
  expect(html).toContain("숙제 2 / 3 완료");
  expect(html).toMatch(/data-done="true"[^>]*>.*수학 익힘책.*완료/);
  expect(html).toMatch(/data-done="false"[^>]*>.*영어 단어.*미완료/);
  expect(html).not.toContain("이 날은 정원 공부 기록과 마감 숙제가 없어요");
});

test("a day with no records shows 0분 and an empty-state note", () => {
  const rows: DayRow[] = [{ ...base, link_id: "1", student_label: "가상 학생", focus_seconds: 0, homework_due: 0, homework_done: 0, homework: [] }];
  const html = renderToStaticMarkup(TeacherDay({ date: "2026-12-08", today: "2026-12-08", rows, failed: false }));
  expect(html).toContain("공부 0분");
  expect(html).toContain("마감 숙제 없음");
  expect(html).toContain("이 날은 정원 공부 기록과 마감 숙제가 없어요.");
});

test("dates before the connection show no values; future dates and errors show notices", () => {
  const hidden: DayRow[] = [{ link_id: "1", student_label: "가상 학생", connected_on: "2026-12-05", visible: false, focus_seconds: null, homework_due: null, homework_done: null, homework: null }];
  const html = renderToStaticMarkup(TeacherDay({ date: "2026-12-01", today: "2026-12-08", rows: hidden, failed: false }));
  expect(html).toContain("12월 5일에 연결해서, 그 전 날짜 기록은 볼 수 없어요.");
  expect(html).not.toContain("공부 0분");
  expect(renderToStaticMarkup(TeacherDay({ date: "2026-12-09", today: "2026-12-08", rows: [], failed: false }))).toContain("아직 오지 않은 날짜예요");
  expect(renderToStaticMarkup(TeacherDay({ date: "2026-12-08", today: "2026-12-08", rows: [], failed: true }))).toContain("불러오지 못했습니다");
  expect(renderToStaticMarkup(TeacherDay({ date: "2026-12-08", today: "2026-12-08", rows: [], failed: false }))).toContain("연결된 학생이 없어요");
});

test("SQL keeps the approved scope: definer, pinned search_path, authenticated only, no notebook or detail fields", () => {
  const sql = readFileSync("supabase/migrations/202612080001_teacher_day.sql", "utf8");
  expect(sql).toContain("security definer set search_path = ''");
  expect(sql).toContain("revoke all on function public.teacher_day_overview(date) from public, anon, authenticated;");
  expect(sql).toContain("grant execute on function public.teacher_day_overview(date) to authenticated;");
  expect(sql).toContain("least(14400");
  expect(sql).toContain("at time zone 'Asia/Seoul'");
  const body = sql.slice(sql.indexOf("return query"));
  expect(body).not.toMatch(/study_plans|detail|feedback|acknowledged_at|student_last_seen/);
});
