import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({ context: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ studentContext: mocks.context }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { changePlan, savePlan } from "@/app/plans/actions";

const id = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";
const single = vi.fn();
const query = {
  insert: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(), single,
};
const from = vi.fn(() => query);
const formFor = (kind: string) => {
  const form = new FormData();
  form.set("title", "가상 회귀 검사"); form.set("subject", "수학");
  form.set("target_date", "2026-11-03"); form.set("minutes", "40");
  if (kind !== "create") form.set("id", id);
  if (["complete", "undo", "archive"].includes(kind)) form.set("operation", kind);
  if (kind === "archive") form.set("confirmed", "yes");
  return form;
};

beforeEach(() => {
  vi.clearAllMocks();
  single.mockReset();
  mocks.context.mockReset();
  mocks.context.mockResolvedValue({ db: { from }, user: { id: userId } });
});

describe.each(["create", "edit", "complete", "undo", "archive"])("계획 액션 %s", (kind) => {
  const invoke = () => (["create", "edit"].includes(kind) ? savePlan : changePlan)({ message: "", ok: true }, formFor(kind));

  test.each([
    ["DB 오류", { data: { id }, error: { code: "42501" } }],
    ["영행 single 오류", { data: null, error: { code: "PGRST116" } }],
    ["결과 null", { data: null, error: null }],
  ])("%s일 때 성공과 재검증을 금지한다", async (_label, result) => {
    single.mockResolvedValue(result);
    const state = await invoke();
    expect(single).toHaveBeenCalledOnce();
    expect(state.ok).not.toBe(true);
    expect(state.message).toBeTruthy();
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  test("서버 인가 실패 시 DB 쓰기와 성공을 금지한다", async () => {
    mocks.context.mockRejectedValue(new Error("synthetic unauthorized"));
    const state = await invoke();
    expect(state.ok).not.toBe(true);
    expect(from).not.toHaveBeenCalled();
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  test("DB 요청 예외 시 성공을 반환하지 않는다", async () => {
    single.mockRejectedValue(new Error("synthetic connection failure"));
    expect((await invoke()).ok).not.toBe(true);
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });

  test("저장 행을 확인한 경우에만 성공과 목록 재검증을 수행한다", async () => {
    single.mockResolvedValue({ data: { id }, error: null });
    const state = await invoke();
    expect(state.ok).toBe(true);
    expect(mocks.context).toHaveBeenCalledOnce();
    expect(from).toHaveBeenCalledWith("study_plans");
    expect(query.select).toHaveBeenCalledWith("id");
    expect(single).toHaveBeenCalledOnce();
    // 완료·삭제는 정원 오늘 할 일도 갱신한다.
    if (kind === "create" || kind === "edit") expect(mocks.revalidate).toHaveBeenCalledExactlyOnceWith("/plans");
    else expect(mocks.revalidate.mock.calls).toEqual([["/plans"], ["/garden"], ["/"]]);
    if (kind !== "create") {
      expect(query.eq).toHaveBeenCalledWith("id", id);
      expect(query.eq).toHaveBeenCalledWith("student_id", userId);
      expect(query.is).toHaveBeenCalledWith("archived_at", null);
    }
    if (kind === "complete" || kind === "undo") expect(query.update).toHaveBeenCalledWith({ completed: kind === "complete" });
    if (kind === "archive") expect(query.update).toHaveBeenCalledWith({ archived_at: expect.any(String) });
  });
});
