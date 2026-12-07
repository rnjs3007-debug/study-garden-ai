import { beforeEach, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ client: vi.fn(), verify: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
import { GET } from "@/app/auth/confirm/route";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.client.mockResolvedValue({ auth: { verifyOtp: mocks.verify } });
});

test.each(["", "?type=recovery", "?token_hash=synthetic&type=admin", `?token_hash=${"x".repeat(513)}&type=email`])("invalid callback parameters fail closed: %s", async (query) => {
  const response = await GET(new NextRequest(`http://localhost/auth/confirm${query}`));
  expect(response.headers.get("location")).toBe("http://localhost/auth/link-error");
  expect(mocks.client).not.toHaveBeenCalled();
});

test.each(["otp_expired", "otp_disabled"])("provider rejection %s never grants recovery", async (code) => {
  mocks.verify.mockResolvedValue({ error: { code } });
  const response = await GET(new NextRequest("http://localhost/auth/confirm?token_hash=synthetic&type=recovery&next=https://example.invalid"));
  expect(response.headers.get("location")).toBe("http://localhost/auth/link-error");
});

test("provider exception fails closed", async () => {
  mocks.verify.mockRejectedValue(new Error("synthetic offline"));
  const response = await GET(new NextRequest("http://localhost/auth/confirm?token_hash=synthetic&type=recovery"));
  expect(response.headers.get("location")).toBe("http://localhost/auth/link-error");
});

test.each([["email", "/plans"], ["signup", "/plans"], ["recovery", "/reset-password"]])("verified %s ignores external destination", async (type, destination) => {
  mocks.verify.mockResolvedValue({ error: null });
  const response = await GET(new NextRequest(`http://localhost/auth/confirm?token_hash=synthetic&type=${type}&next=https://example.invalid`));
  expect(mocks.verify).toHaveBeenCalledWith({ token_hash: "synthetic", type });
  expect(response.headers.get("location")).toBe(`http://localhost${destination}`);
});
