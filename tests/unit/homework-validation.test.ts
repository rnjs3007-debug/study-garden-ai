import { describe, expect, test } from "vitest";
import { homeworkPagination, homeworkStatus, parseStudentRegistration, parseHomework, parseHomeworkAction, parseReview } from "../../src/lib/homework-validation";
const id = "f2000000-0000-4000-8000-000000000001";
function form(values: Record<string, string>) { const data = new FormData(); Object.entries(values).forEach(([k, v]) => data.set(k, v)); return data; }
describe("숙제 알림장 입력 경계", () => {
  test("빈 제목, 초과 길이, 존재하지 않는 날짜 거부", () => {
    for (const patch of [{ title: " " }, { title: "a".repeat(121) }, { due_date: "2026-02-30" }, { link_id: "other" }, { detail: "a".repeat(2001) }]) {
      expect(() => parseHomework(form({ link_id: id, title: "수학", detail: "복습", due_date: "2026-11-04", ...patch }))).toThrow();
    }
  });
  test("유효한 숙제와 학생 이메일 정규화", () => {
    expect(parseHomework(form({ link_id: id, title: " 수학 ", detail: "", due_date: "2026-11-04" })).p_title).toBe("수학");
    expect(parseStudentRegistration(form({ email: " Student@Example.com ", student_label: " 학생 ", teacher_label: " 수학 선생님 " }))).toEqual({ p_email: "student@example.com", p_student_label: "학생", p_teacher_label: "수학 선생님" });
    for (const patch of [{ email: "invalid" }, { email: "" }, { student_label: " " }, { teacher_label: "a".repeat(41) }]) {
      expect(() => parseStudentRegistration(form({ email: "student@example.com", student_label: "학생", teacher_label: "선생님", ...patch }))).toThrow();
    }
  });
  test("허용하지 않은 상태와 잘못된 검토 버전 거부", () => {
    expect(() => parseHomeworkAction("admin", ["read", "complete"])).toThrow();
    for (const version of ["-1", "1.5", "2147483648", ""]) expect(() => parseReview(form({ id, version, feedback: "" }))).toThrow();
  });
  test("학생 완료와 교사 확인 구분 및 오래된 확인 무효", () => {
    expect(homeworkStatus({ completed_at: null, acknowledged_at: null, progress_version: 0, reviewed_version: null })).toBe("아직 읽지 않음");
    expect(homeworkStatus({ completed_at: "date", acknowledged_at: "date", progress_version: 3, reviewed_version: 1 })).toBe("숙제 완료 · 선생님 확인 전");
    expect(homeworkStatus({ completed_at: "date", acknowledged_at: "date", progress_version: 3, reviewed_version: 3 })).toBe("선생님 확인 완료");
  });
  test("페이지 입력 제한과 추가 한 행 조회", () => {
    expect(homeworkPagination("2")).toEqual({ page: 2, from: 30, to: 60 });
    for (const value of ["0", "-1", "abc", "1000000"]) expect(homeworkPagination(value).page).toBe(1);
  });
});
