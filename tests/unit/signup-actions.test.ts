import { beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({ signup: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signUp: mocks.signup } }) }));
vi.mock("@/lib/supabase/config", () => ({ siteOrigin: () => "http://localhost:3000" }));
import { signup } from "@/app/auth/actions";

const form = () => {
  const data = new FormData();
  data.set("email", "fixture@example.invalid");
  data.set("password", "Synthetic-test-123!");
  data.set("password_confirmation", "Synthetic-test-123!");
  return data;
};
beforeEach(() => vi.resetAllMocks());
test("가입 거절은 원본 오류나 허용 목록을 노출하지 않고 다음 행동을 안내한다", async () => {
  mocks.signup.mockResolvedValue({ error: { status: 403, message: "private database details" } });
  const result = await signup({ message: "" }, form());
  expect(result.ok).not.toBe(true);
  expect(result.message).toContain("담당 선생님");
  expect(result.message).toContain("비밀번호 찾기");
  expect(result.message).not.toContain("private database details");
});
test("가입 성공 응답만으로 인증 완료라고 안내하지 않는다", async () => {
  mocks.signup.mockResolvedValue({ error: null });
  const result = await signup({ message: "" }, form());
  expect(result.ok).toBe(true);
  expect(result.message).toContain("안내를 받을 수 있다면");
});
test("발송 요청 제한 안내를 유지한다", async () => {
  mocks.signup.mockResolvedValue({ error: { status: 429 } });
  expect((await signup({ message: "" }, form())).message).toContain("잠시 후");
});
