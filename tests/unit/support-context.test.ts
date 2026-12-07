import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.create }));
import { supportContext } from "@/lib/supabase/support";
const user = { id: "synthetic-user" };
const getUser = vi.fn();
const single = vi.fn();
const chain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single };
const from = vi.fn(() => chain);
beforeEach(() => { vi.clearAllMocks(); mocks.create.mockResolvedValue({ auth: { getUser }, from }); getUser.mockResolvedValue({ data: { user }, error: null }); });
test.each(["student", "admin"] as const)("활성 %s 역할만 허용한다", async (role) => {
  single.mockResolvedValue({ data: { role, account_status: "active" }, error: null }); expect((await supportContext(role)).user).toBe(user); expect(chain.eq).toHaveBeenCalledWith("user_id", user.id);
});
test.each([
  ["student", "admin", "active"], ["admin", "student", "active"], ["student", "teacher", "active"],
  ["student", "student", "suspended"], ["admin", "admin", "suspended"],
] as const)("요구 %s 실제 %s/%s 차단", async (wanted, role, account_status) => {
  single.mockResolvedValue({ data: { role, account_status }, error: null }); await expect(supportContext(wanted)).rejects.toThrow();
});
test("인증 실패와 권한 조회 실패를 거부한다", async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: null }); await expect(supportContext("student")).rejects.toThrow(); expect(from).not.toHaveBeenCalled();
  getUser.mockResolvedValue({ data: { user }, error: null }); single.mockResolvedValue({ data: { role: "admin", account_status: "active" }, error: { code: "error" } }); await expect(supportContext("admin")).rejects.toThrow();
});
