import { beforeEach, expect, test, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const state = vi.hoisted(() => ({ result: { ok: false, message: "" } }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useActionState: () => [state.result, "/test-action", false],
}));
vi.mock("@/app/auth/actions", () => ({ login: vi.fn(), signup: vi.fn(), forgotPassword: vi.fn(), resetPassword: vi.fn() }));
import { AuthForm } from "@/components/auth-form";

beforeEach(() => { state.result = { ok: false, message: "" }; });

test("reset success removes password inputs and repeated save, providing a native GET destination", () => {
  state.result = { ok: true, message: "변경 성공" };
  const html = renderToStaticMarkup(createElement(AuthForm, { mode: "reset" }));
  expect(html).toContain("비밀번호 변경이 완료되었습니다.");
  expect(html).toContain('action="/plans"');
  expect(html).toContain('method="get"');
  expect(html).toContain("내 공부 계획 열기");
  expect(html).not.toContain('type="password"');
  expect(html).not.toContain("새 비밀번호 저장");
});

test("reset failure retains retry form and does not claim success", () => {
  state.result = { ok: false, message: "기존 비밀번호와 같습니다." };
  const html = renderToStaticMarkup(createElement(AuthForm, { mode: "reset" }));
  expect(html).toContain("기존 비밀번호와 같습니다.");
  expect(html).toContain('type="password"');
  expect(html).toContain("새 비밀번호 저장");
  expect(html).not.toContain("내 공부 계획 열기");
});

test.each(["signup", "forgot"] as const)("%s mail request success shows conditional next steps without credential fields", (mode) => {
  const notice = "입력한 주소로 안내를 받을 수 있다면 메일이 발송됩니다.";
  state.result = { ok: true, message: notice };
  const html = renderToStaticMarkup(createElement(AuthForm, { mode }));
  expect(html).toContain("메일을 확인해주세요");
  expect(html).toContain(notice);
  expect(html).toContain("받은편지함과 스팸함");
  expect(html).toContain("메일이 도착했다면");
  expect(html).toContain(mode === "signup" ? "가입 확인을 마친 뒤" : "새 비밀번호를 저장한 뒤");
  expect(html).toContain(`action="${mode === "signup" ? "/signup" : "/forgot-password"}"`);
  expect(html).toContain('method="get"');
  expect(html).toContain("이메일을 다시 입력하기");
  expect(html).toContain('href="/login"');
  expect(html).not.toContain("<input");
  expect(html).not.toContain("인증이 완료");
  expect(html).not.toContain("메일을 보냈습니다");
});

test.each(["signup", "forgot"] as const)("%s unsuccessful request retains email form", (mode) => {
  state.result = { ok: false, message: "메일 요청이 많습니다. 잠시 후 다시 시도해주세요." };
  const html = renderToStaticMarkup(createElement(AuthForm, { mode }));
  expect(html).toContain('type="email"');
  expect(html).toContain(state.result.message);
  expect(html).not.toContain("이메일을 다시 입력하기");
});
