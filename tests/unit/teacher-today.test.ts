import { expect, test } from "vitest";
import { formatDuration, formatSeoulTime, TeacherToday, type TodayRow } from "../../src/components/teacher-today";
import { renderToStaticMarkup } from "react-dom/server";

test("formats Seoul time and durations", () => {
  expect(formatSeoulTime("2026-11-12T00:05:00Z")).toBe("오전 9:05");
  expect(formatSeoulTime("2026-11-12T05:30:00Z")).toBe("오후 2:30");
  expect(formatSeoulTime("2026-11-12T15:00:00Z")).toBe("오전 12:00");
  expect(formatDuration(0)).toBe("0분");
  expect(formatDuration(3599)).toBe("59분");
  expect(formatDuration(5400)).toBe("1시간 30분");
});

test("shows only today access, today focus time and studying state", () => {
  const rows: TodayRow[] = [
    { link_id: "1", student_label: "가상 학생", seen_today_at: "2026-11-12T00:05:00Z", focus_seconds_today: "1800", studying: true },
    { link_id: "2", student_label: "가상 학생2", seen_today_at: null, focus_seconds_today: 0, studying: false },
  ];
  const html = renderToStaticMarkup(TeacherToday({ rows, failed: false }));
  expect(html).toContain("오늘 오전 9:05 접속");
  expect(html).toContain("공부 30분");
  expect(html).toContain("공부 중");
  expect(html).toContain("오늘 접속 전");
  const list = html.slice(html.indexOf("<ul"));
  expect(list).not.toMatch(/완료|계획|숙제/);
});
