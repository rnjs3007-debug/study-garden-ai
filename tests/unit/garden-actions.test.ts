import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ context: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ studentContext: mocks.context }));
import { gardenCommand } from "../../src/app/garden/actions";
beforeEach(() => { vi.clearAllMocks(); mocks.context.mockResolvedValue({ db: { rpc: mocks.rpc } }); });
test("invalid identity parameter never reaches DB", async () => {
 expect((await gardenCommand("start", "bad-id")).error).toBeTruthy(); expect(mocks.context).not.toHaveBeenCalled();
});
test("server role refusal never invokes privileged RPC", async () => {
 mocks.context.mockRejectedValue(new Error("denied")); expect((await gardenCommand("status")).error).toBeTruthy(); expect(mocks.rpc).not.toHaveBeenCalled();
});
test("RPC failure never pretends timer saved", async () => {
 mocks.rpc.mockResolvedValue({ data: null, error: { message: "internal secret" } }); const result = await gardenCommand("end", "11111111-1111-4111-8111-111111111111"); expect(result.data).toBeUndefined(); expect(result.error).not.toContain("internal secret");
});
test("only explicit validated state transitions are sent, no client duration", async () => {
 mocks.rpc.mockResolvedValue({ data: { totalSeconds: 0 }, error: null }); await gardenCommand("presence", null, null, false);
 expect(mocks.rpc).toHaveBeenCalledWith("garden_command", { p_command: "presence", p_session: null, p_plan: null, p_visible: false });
});
