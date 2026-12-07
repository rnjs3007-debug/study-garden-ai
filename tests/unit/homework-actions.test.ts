import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ context: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/homework-server", () => ({ homeworkContext: mocks.context }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { assignHomework, registerStudent, updateHomework, reviewHomework, archiveHomework, changeConnection, cancelStudentRegistration } from "@/app/homework/actions";
const rpc = vi.fn();
const id = "f2000000-0000-4000-8000-000000000001";
function form() { const f = new FormData(); Object.entries({ id, link_id: id, title: "가상 숙제", detail: "", due_date: "2026-11-04", email: "student@example.com", student_label: "가상 학생", teacher_label: "가상 선생님", action: "complete", role: "student", version: "1", feedback: "확인" }).forEach(([k,v]) => f.set(k,v)); return f; }
beforeEach(() => { vi.clearAllMocks(); mocks.context.mockReset(); mocks.context.mockResolvedValue({ db: { rpc } }); rpc.mockReset(); });
test.each([
  [assignHomework, "teacher"], [registerStudent, "teacher"], [cancelStudentRegistration, "teacher"], [reviewHomework, "teacher"], [archiveHomework, "teacher"], [updateHomework, "student"],
] as const)("역할 검사 후 RPC 오류를 성공으로 표시하지 않음", async (invoke, role) => {
  rpc.mockResolvedValue({ error: { code: "42501" } });
  expect((await invoke({ message: "" }, form())).ok).not.toBe(true);
  expect(mocks.context).toHaveBeenCalledWith(role);
  expect(mocks.revalidate).not.toHaveBeenCalled();
  mocks.context.mockRejectedValue(new Error("suspended")); rpc.mockClear();
  expect((await invoke({ message: "" }, form())).ok).not.toBe(true);
  expect(rpc).not.toHaveBeenCalled();
});
test("연결 폼 role 변조도 현재 DB 역할 검사를 통과해야 함", async () => {
  const f = form(); f.set("action", "revoke"); f.set("role", "teacher");
  mocks.context.mockRejectedValue(new Error("actual role student"));
  expect((await changeConnection({ message: "" }, f)).ok).not.toBe(true);
  expect(mocks.context).toHaveBeenCalledWith("teacher"); expect(rpc).not.toHaveBeenCalled();
});
test("이메일 등록은 검증된 결과만 성공으로 표시", async () => {
  for (const data of [null, "unexpected"]) {
    rpc.mockResolvedValue({ data, error: null }); expect((await registerStudent({ message: "" }, form())).ok).not.toBe(true);
  }
  for (const data of ["linked", "waiting"]) {
    rpc.mockResolvedValue({ data, error: null }); expect((await registerStudent({ message: "" }, form())).ok).toBe(true);
  }
  expect(rpc).toHaveBeenCalledWith("homework_register_email", { p_email: "student@example.com", p_student_label: "가상 학생", p_teacher_label: "가상 선생님" });
});
test("제거한 연결 승인·거절 요청은 RPC에 전달하지 않음", async () => {
  for (const action of ["approve", "reject"]) {
    const f = form(); f.set("action", action);
    expect((await changeConnection({ message: "" }, f)).ok).not.toBe(true);
  }
  expect(rpc).not.toHaveBeenCalled();
});
test("가입 대기 취소는 교사 권한과 유효 ID가 필요", async () => {
  const f = form(); f.set("id", "not-an-id");
  expect((await cancelStudentRegistration({ message: "" }, f)).ok).not.toBe(true);
  expect(rpc).not.toHaveBeenCalled();
  rpc.mockResolvedValue({ error: null });
  expect((await cancelStudentRegistration({ message: "" }, form())).ok).toBe(true);
  expect(rpc).toHaveBeenCalledWith("homework_cancel_email", { p_id: id });
});

test("저장 성공 후에만 학생/교사 경로 갱신", async () => {
  rpc.mockResolvedValue({ error: null }); expect((await updateHomework({ message: "" }, form())).ok).toBe(true);
  expect(mocks.revalidate).toHaveBeenCalledWith("/homework"); expect(mocks.revalidate).toHaveBeenCalledWith("/teacher");
});
