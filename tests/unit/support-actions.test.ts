import { beforeEach, expect, test, vi, describe } from "vitest";
const mocks = vi.hoisted(() => ({ context: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/supabase/support", () => ({ supportContext: mocks.context }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { createTicket, replyTicket, updateTicketStatus } from "@/app/support/actions";
const id = "11111111-1111-4111-8111-111111111111";
const query = { insert: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), single: vi.fn() };
const from = vi.fn(() => query);
const form = () => { const value = new FormData(); value.set("category", "기타"); value.set("title", "테스트"); value.set("body", "가상 문의"); value.set("ticket_id", id); value.set("status", "완료"); return value; };
beforeEach(() => { vi.clearAllMocks(); query.single.mockReset(); mocks.context.mockReset(); mocks.context.mockResolvedValue({ db: { from }, user: { id } }); });
describe.each([
  ["create", createTicket, "student", "support_tickets"],
  ["reply", replyTicket, "admin", "support_replies"],
  ["status", updateTicketStatus, "admin", "support_tickets"],
] as const)("문의 %s", (kind, invoke, role, table) => {
  test.each([{ data: null, error: null }, { data: null, error: { code: "42501" } }, { data: null, error: { code: "PGRST205" } }])("실패/미적용 DB/영행을 성공으로 표시하지 않는다: %j", async (result) => {
    query.single.mockResolvedValue(result); expect((await invoke({ message: "" }, form())).ok).not.toBe(true); expect(mocks.revalidate).not.toHaveBeenCalled();
  });
  test("인가 실패와 연결 예외를 안전하게 처리한다", async () => {
    mocks.context.mockRejectedValue(new Error("unauthorized")); expect((await invoke({ message: "" }, form())).ok).not.toBe(true); expect(from).not.toHaveBeenCalled();
    mocks.context.mockResolvedValue({ db: { from } }); query.single.mockRejectedValue(new Error("network")); expect((await invoke({ message: "" }, form())).ok).not.toBe(true);
  });
  test("서버 역할 확인과 저장된 행 확인 후에만 성공한다", async () => {
    query.single.mockResolvedValue({ data: { id }, error: null }); expect((await invoke({ message: "" }, form())).ok).toBe(true);
    expect(mocks.context).toHaveBeenCalledWith(role); expect(from).toHaveBeenCalledWith(table);
    expect(mocks.revalidate).toHaveBeenCalledWith("/support"); expect(mocks.revalidate).toHaveBeenCalledWith("/admin/support");
    if (kind === "status") { expect(query.update).toHaveBeenCalledWith({ status: "완료" }); expect(query.eq).toHaveBeenCalledWith("id", id); }
    if (kind === "reply") expect(query.insert).toHaveBeenCalledWith({ ticket_id: id, body: "가상 문의" });
  });
});
test("DB 문의 한도 거부는 성공이 아닌 안내를 반환한다", async () => {
  query.single.mockResolvedValue({ data: null, error: { code: "P0001" } }); const result = await createTicket({ message: "" }, form()); expect(result.ok).not.toBe(true); expect(result.message).toContain("5개"); expect(mocks.revalidate).not.toHaveBeenCalled();
});
