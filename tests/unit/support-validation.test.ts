import { expect, test } from "vitest";
import { parseTicket, parseReply, parseSupportStatus } from "@/lib/support-validation";
function ticket() { const form = new FormData(); form.set("category", "기타"); form.set("title", "문의"); form.set("body", "테스트 내용"); return form; }
test("권한/소유자/상태 입력은 문의 생성 값에 포함하지 않는다", () => {
  const form = ticket(); form.set("student_id", "forged"); form.set("status", "완료"); form.set("role", "admin");
  expect(parseTicket(form)).toEqual({ category: "기타", title: "문의", body: "테스트 내용" });
});
test.each([["title", " "], ["title", "a".repeat(101)], ["body", ""], ["body", "a".repeat(2001)], ["category", "admin"]])("%s 경계를 거부한다", (field, value) => { const form = ticket(); form.set(field, value); expect(() => parseTicket(form)).toThrow(); });
test("입력 파서는 텍스트 원문을 유지한다 (화면 escaping 검사를 대체하지 않음)", () => { const form = ticket(); form.set("body", "<script>alert(1)</script>"); expect(parseTicket(form).body).toBe("<script>alert(1)</script>"); });
test("답변/상태의 잘못된 ID와 상태를 거부한다", () => {
  const form = ticket(); form.set("ticket_id", "bad"); expect(() => parseReply(form)).toThrow();
  form.set("ticket_id", "11111111-1111-4111-8111-111111111111"); form.set("status", "삭제"); expect(() => parseSupportStatus(form)).toThrow();
});
