import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { isRunning, shouldResumeAfterReload } from "../../src/lib/garden-autopause";
import type { FocusSession } from "../../src/lib/garden";

const mocks = vi.hoisted(() => ({ context: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ studentContext: mocks.context }));
import { POST } from "@/app/api/garden/pause/route";

const id = "11111111-1111-4111-8111-111111111111";
const session = (status: FocusSession["status"]): FocusSession => ({ id, plan_id: null, status, elapsed_seconds: 60, running_since: status === "running" ? "2026-12-07T00:00:00Z" : null, started_at: "2026-12-07T00:00:00Z", ended_at: status === "ended" ? "2026-12-07T01:00:00Z" : null });

describe("자동 일시정지 규칙", () => {
  test("진행 중일 때만 멈춘다", () => {
    expect(isRunning(session("running"))).toBe(true);
    expect(isRunning(session("paused"))).toBe(false);
    expect(isRunning(null)).toBe(false);
  });
  test("새로고침 + 직전에 자동으로 멈춘 같은 세션일 때만 이어서 시작", () => {
    expect(shouldResumeAfterReload("reload", id, session("paused"))).toBe(true);
    expect(shouldResumeAfterReload("navigate", id, session("paused"))).toBe(false);
    expect(shouldResumeAfterReload("back_forward", id, session("paused"))).toBe(false);
    expect(shouldResumeAfterReload("reload", null, session("paused"))).toBe(false);
    expect(shouldResumeAfterReload("reload", "22222222-2222-4222-8222-222222222222", session("paused"))).toBe(false);
    expect(shouldResumeAfterReload("reload", id, session("running"))).toBe(false);
    expect(shouldResumeAfterReload("reload", id, session("ended"))).toBe(false);
  });
});

describe("일시정지 요청 주소(/api/garden/pause)", () => {
  const rpc = vi.fn();
  beforeEach(() => { vi.clearAllMocks(); rpc.mockResolvedValue({ error: null }); mocks.context.mockResolvedValue({ db: { rpc } }); });
  const request = (body: unknown, origin: string | null = "https://garden.example", fetchSite?: string) => new Request("https://garden.example/api/garden/pause", {
    method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { host: "garden.example", "content-type": "text/plain;charset=UTF-8", ...(origin ? { origin } : {}), ...(fetchSite ? { "sec-fetch-site": fetchSite } : {}) },
  });
  test("같은 사이트·본인 세션이면 pause만 호출", async () => {
    const response = await POST(request({ session: id }));
    expect(response.status).toBe(204);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("garden_command", { p_command: "pause", p_session: id, p_plan: null, p_visible: null });
  });
  test("브라우저가 같은 사이트라고 알려주면 허용, 다른 사이트라고 하면 거절", async () => {
    expect((await POST(request({ session: id }, null, "same-origin"))).status).toBe(204);
    expect((await POST(request({ session: id }, "https://garden.example", "cross-site"))).status).toBe(403);
    expect((await POST(request({ session: id }, "https://garden.example", "same-site"))).status).toBe(403);
  });
  test("다른 사이트·Origin 없음은 거절", async () => {
    expect((await POST(request({ session: id }, "https://evil.example"))).status).toBe(403);
    expect((await POST(request({ session: id }, null))).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });
  test("잘못된 본문은 거절", async () => {
    for (const body of ["not json", { session: "x" }, { session: 1 }, {}]) expect((await POST(request(body))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  test("로그인·학생 확인 실패는 401, DB 거절은 409", async () => {
    mocks.context.mockRejectedValueOnce(new Error("login"));
    expect((await POST(request({ session: id }))).status).toBe(401);
    rpc.mockResolvedValueOnce({ error: { code: "42501" } });
    expect((await POST(request({ session: id }))).status).toBe(409);
  });
});

describe("쉼터는 기록하지 않는다", () => {
  test("쉼터 페이지는 DB·접속 기록을 쓰지 않는다", () => {
    const source = readFileSync("src/app/rest/page.tsx", "utf8") + readFileSync("src/components/rest-room.tsx", "utf8");
    expect(source).not.toMatch(/touchStudentSeen|createClient|supabase|localStorage|sessionStorage|fetch\(/);
  });
});
