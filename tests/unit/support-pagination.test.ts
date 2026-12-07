import { beforeEach, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { supportPagination } from "@/lib/support-pagination";
const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.create, touchStudentSeen: async () => undefined }));
vi.mock("@/lib/supabase/config", () => ({ supabaseConfig: () => ({}) }));
vi.mock("@/components/auth-page", () => ({ SetupNotice: () => null }));
vi.mock("@/components/plan-forms", () => ({ LogoutButton: () => null }));
vi.mock("@/components/support-forms", () => ({ SupportForm: () => null, SupportStatusForm: () => null }));
import { SupportPage } from "@/components/support-page";
const fixtures = Array.from({ length: 51 }, (_, index) => ({ id: `ticket-${index}`, title: `문의-${index}`, category: "기타", body: "<script>unsafe</script>", status: "접수", created_at: "2026-11-03T00:00:00Z" }));
const order = vi.fn().mockReturnThis();
const eq = vi.fn().mockReturnThis();
const range = vi.fn(async (from: number, to: number) => ({ data: fixtures.slice(from, to + 1), error: null }));
const query = { select: vi.fn().mockReturnThis(), order, eq, range };
const replyIn = vi.fn().mockReturnThis();
beforeEach(() => { vi.clearAllMocks(); });
function setup(admin: boolean) {
  mocks.create.mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: { id: "student-a" } }, error: null }) },
    from: (table: string) => {
      if (table === "support_tickets") return query;
      if (table === "support_replies") return { select: vi.fn().mockReturnThis(), in: replyIn, order: async () => ({ data: [{ id: "reply", ticket_id: "ticket-50", body: "오래된 문의 답변", created_at: "2026-11-03T01:00:00Z" }], error: null }) };
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: async () => ({ data: { role: admin ? "admin" : "student", account_status: "active" }, error: null }) };
    },
  });
}
test.each([undefined, "0", "-1", "1.5", "1e2", "9999999999999999999", ["2", "3"], "<script>"])("비정상 페이지 %j는 첫 페이지", (value) => { expect(supportPagination(value).page).toBe(1); });
test.each([false, true])("51번째 문의와 답변까지 페이지 이동으로 접근 가능(admin=%s)", async (admin) => {
  setup(admin);
  const path = admin ? "/admin/support" : "/support";
  const first = renderToStaticMarkup(await SupportPage({ admin, page: "1" }));
  expect(first).toContain(`href="${path}?page=2"`); expect(first).not.toContain("문의-50</h2>"); expect(first).toContain("문의-49</h2>");
  expect(first).not.toContain("<script>unsafe"); expect(first).toContain("&lt;script&gt;unsafe");
  expect(range).toHaveBeenCalledWith(0, 50);
  expect(order).toHaveBeenCalledWith("created_at", { ascending: false }); expect(order).toHaveBeenCalledWith("id", { ascending: false });
  const second = renderToStaticMarkup(await SupportPage({ admin, page: "2" }));
  expect(range).toHaveBeenLastCalledWith(50, 100); expect(second).toContain("문의-50</h2>"); expect(second).toContain("오래된 문의 답변");
  expect(second).toContain(`href="${path}?page=1"`); expect(second).not.toContain(`href="${path}?page=3"`);
  expect(replyIn).toHaveBeenLastCalledWith("ticket_id", ["ticket-50"]);
  if (!admin) expect(eq).toHaveBeenCalledWith("student_id", "student-a"); else expect(eq).not.toHaveBeenCalled();
});
