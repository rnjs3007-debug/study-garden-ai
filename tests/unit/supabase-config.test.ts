import { afterEach, describe, expect, it, vi } from "vitest";
import { isPublicKey, siteOrigin, supabaseConfig } from "../../src/lib/supabase/config";

afterEach(() => vi.unstubAllEnvs());
const fakeJwt = (role: string) => `header.${btoa(JSON.stringify({ role }))}.signature`;

describe("공개 키 설정의 보안 경계", () => {
  it("publishable과 legacy anon만 허용한다", () => {
    expect(isPublicKey("sb_publishable_example")).toBe(true);
    expect(isPublicKey(fakeJwt("anon"))).toBe(true);
    for (const key of ["sb_secret_example", fakeJwt("service_role"), fakeJwt("authenticated"), "broken", "a.??.b"]) expect(isPublicKey(key)).toBe(false);
  });
  it("비밀 키 또는 URL 미설정 상태에서는 연결하지 않는다", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_secret_example");
    expect(supabaseConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_example");
    expect(supabaseConfig()?.url).toBe("https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(supabaseConfig()).toBeNull();
  });
  it("외부 HTTP를 거부하고 로컬 HTTP 또는 HTTPS의 origin만 사용한다", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://example.com");
    expect(() => siteOrigin()).toThrow();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://127.0.0.1:3000/path");
    expect(siteOrigin()).toBe("http://127.0.0.1:3000");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/path");
    expect(siteOrigin()).toBe("https://example.com");
  });
});
