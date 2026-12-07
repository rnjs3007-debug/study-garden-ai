import { beforeEach, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const mocks = vi.hoisted(() => ({ create: vi.fn(), config: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.create }));
vi.mock("@/lib/supabase/config", () => ({ supabaseConfig: mocks.config }));
vi.mock("@/components/plan-forms", () => ({ LogoutButton: () => "로그아웃 버튼" }));
import { HomeAccountNav } from "@/components/home-account-nav";
const getUser = vi.fn();
const single = vi.fn();
const query = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single };
const from = vi.fn(() => query);
const user = { id: "private-uuid", email: "hidden@example.invalid", user_metadata: { role: "admin" } };
beforeEach(() => {
  vi.clearAllMocks(); mocks.config.mockReturnValue({}); mocks.create.mockResolvedValue({ auth: { getUser }, from });
  getUser.mockResolvedValue({ data: { user }, error: null }); single.mockResolvedValue({ data: { role: "student", account_status: "active" }, error: null });
});
test("활성 학생 메뉴는 서버 역할로 결정하며 사용자 metadata admin을 무시한다", async () => {
  const html = renderToStaticMarkup(await HomeAccountNav());
  expect(html).toContain('href="/plans"'); expect(html).toContain('href="/support"'); expect(html).not.toContain("문의 관리"); expect(html).not.toContain('href="/login"');
  expect(query.eq).toHaveBeenCalledWith("user_id", user.id); expect(html).not.toContain(user.id); expect(html).not.toContain(user.email);
});
test("활성 관리자에게 문의 관리를 표시한다", async () => {
  single.mockResolvedValue({ data: { role: "admin", account_status: "active" }, error: null });
  const html = renderToStaticMarkup(await HomeAccountNav()); expect(html).toContain('href="/admin/support"'); expect(html).not.toContain('href="/plans"'); expect(html).toContain("로그아웃 버튼");
});

test("활성 선생님은 알림장으로 이동하며 학생 개인 계획 메뉴는 없다", async () => {
  single.mockResolvedValue({ data: { role: "teacher", account_status: "active" }, error: null });
  const html = renderToStaticMarkup(await HomeAccountNav());
  expect(html).toContain('href="/teacher"');
  expect(html).not.toContain('href="/plans"');
  expect(html).not.toContain('href="/admin/support"');
});
test.each([
  { data: { role: "admin", account_status: "suspended" }, error: null },
  { data: { role: "teacher", account_status: "suspended" }, error: null },
  { data: { role: "owner", account_status: "active" }, error: null },
  { data: { role: "admin", account_status: "active" }, error: { code: "unavailable" } },
  { data: null, error: null },
])("권한 조회 실패/정지/지원하지 않는 역할은 관리자 메뉴를 표시하지 않는다: %j", async (result) => {
  single.mockResolvedValue(result); const html = renderToStaticMarkup(await HomeAccountNav());
  expect(html).not.toContain('href="/admin/support"'); expect(html).not.toContain('href="/plans"'); expect(html).toContain('href="/help"'); expect(html).toContain("로그아웃 버튼");
});
test("비로그인/설정 없음은 로그인 메뉴, 권한 조회 없음", async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: { name: "AuthSessionMissingError" } });
  expect(renderToStaticMarkup(await HomeAccountNav())).toContain('href="/login"'); expect(from).not.toHaveBeenCalled();
  vi.clearAllMocks(); mocks.config.mockReturnValue(null); expect(renderToStaticMarkup(await HomeAccountNav())).toContain('href="/login"'); expect(mocks.create).not.toHaveBeenCalled();
});
test("인증 오류/예외는 계정 역할을 노출하지 않는다", async () => {
  getUser.mockResolvedValue({ data: { user }, error: { name: "AuthApiError" } });
  let html = renderToStaticMarkup(await HomeAccountNav()); expect(from).not.toHaveBeenCalled(); expect(html).not.toContain("문의 관리"); expect(html).toContain('href="/help"');
  mocks.create.mockRejectedValue(new Error("network")); html = renderToStaticMarkup(await HomeAccountNav()); expect(html).not.toContain("문의 관리"); expect(html).toContain('href="/login"');
});
