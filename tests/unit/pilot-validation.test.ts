import { describe, expect, it } from "vitest";
import { parsePlan, parseEmail, parsePassword, parseId, parseSpent, validDate } from "../../src/lib/pilot-validation";

function form(overrides: Record<string, string> = {}) {
  const data = new FormData();
  Object.entries({ title: "  수학 복습  ", subject: "수학", target_date: "2028-02-29", minutes: "40", ...overrides }).forEach(([key, value]) => data.set(key, value));
  return data;
}

describe("학생 계획 입력 경계", () => {
  it("정상 입력을 정리하고 소유자 변조 필드를 무시한다", () => {
    expect(parsePlan(form({ student_id: "other-user", completed: "true" }))).toEqual({ title: "수학 복습", subject: "수학", target_date: "2028-02-29", minutes: 40 });
  });
  it.each(["0", "1441", "-1", "1.5", "1e2", "Infinity"])("분 값 %s를 거부한다", (minutes) => expect(() => parsePlan(form({ minutes }))).toThrow());
  it.each(["", "  "])("예상 시간 %j는 선택이라 비워 둘 수 있다", (minutes) => expect(parsePlan(form({ minutes })).minutes).toBeNull());
  it.each(["○○수학학원", "영어 과외", "가".repeat(30)])("과목 칸에 학원·과외 이름 %s를 허용한다", (subject) => expect(parsePlan(form({ subject })).subject).toBe(subject));
  it("과목 칸 앞뒤·연속 공백을 정리한다", () => expect(parsePlan(form({ subject: "  ○○   영어  " })).subject).toBe("○○ 영어"));
  it.each(["1", "1440"])("분 경계 %s를 허용한다", (minutes) => expect(parsePlan(form({ minutes })).minutes).toBe(Number(minutes)));
  it.each(["2027-02-29", "2026-04-31", "2026-13-01", "2026-1-01", "1999-12-31", "2101-01-01"])("존재하지 않거나 범위 밖 날짜 %s를 거부한다", (date) => expect(validDate(date)).toBe(false));
  it("공백 제목, 초과 제목, 빈 과목, 30자 초과 과목을 거부한다", () => {
    const invalid: Record<string, string>[] = [{ title: "  " }, { title: "가".repeat(121) }, { subject: "   " }, { subject: "가".repeat(31) }];
    for (const override of invalid) expect(() => parsePlan(form(override))).toThrow();
  });
  it("UUID 형식만 받는다", () => {
    expect(parseId("12345678-1234-1234-1234-123456789abc")).toBe("12345678-1234-1234-1234-123456789abc");
    expect(() => parseId("anything")).toThrow();
  });
});

describe("가입 입력", () => {
  it("네이버 등 일반 이메일을 허용하고 공백을 정리한다", () => expect(parseEmail(" student@example.com ")).toBe("student@example.com"));
  it("주소가 아니면 거부한다", () => expect(() => parseEmail("student")).toThrow());
  it("비밀번호 길이를 검사하지만 내용을 바꾸지 않는다", () => {
    expect(parsePassword("a long password ")).toBe("a long password ");
    expect(() => parsePassword("short")).toThrow();
    expect(() => parsePassword("x".repeat(129))).toThrow();
  });
});

describe("걸린 시간 직접 입력", () => {
  const form = (value?: string) => { const data = new FormData(); if (value !== undefined) data.set("spent_minutes", value); return data; };
  it("비우면 null(지움)", () => { expect(parseSpent(form())).toBeNull(); expect(parseSpent(form("  "))).toBeNull(); });
  it("1~1440 정수만 허용", () => {
    expect(parseSpent(form("45"))).toBe(45);
    expect(parseSpent(form("1440"))).toBe(1440);
    for (const bad of ["0", "1441", "-3", "1.5", "abc", "1e2"]) expect(() => parseSpent(form(bad))).toThrow("걸린 시간");
  });
});
