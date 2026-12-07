import { describe, expect, it, vi } from "vitest";
import { assertTestDatabase } from "../../scripts/test-db-guard.mjs";

const TEST = "https://testproject.supabase.co";
const PROD = "https://prodproject.supabase.co";
const ok = vi.fn(async () => new Response("{}", { status: 200 }));

describe("테스트 DB 사전 검사", () => {
  it("DB 설정이 없으면 DB 미연결 모드", async () => {
    await expect(assertTestDatabase({ env: {}, fetchImpl: ok })).resolves.toEqual({ mode: "no-db" });
  });
  it("운영 비교값이 없으면 실행하지 않는다", async () => {
    await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: TEST }, fetchImpl: ok })).rejects.toThrow("PROD_SUPABASE_URL");
  });
  it("운영 프로젝트와 같으면 즉시 멈춘다(끝 슬래시·대소문자·공백이 달라도)", async () => {
    await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: `${PROD}/`, PROD_SUPABASE_URL: ` ${PROD.toUpperCase()} ` }, fetchImpl: ok })).rejects.toThrow("운영 프로젝트와 같습니다");
    expect(ok).not.toHaveBeenCalled();
  });
  it("테스트 프로젝트면 연결 확인 후 통과", async () => {
    await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: TEST, PROD_SUPABASE_URL: PROD }, fetchImpl: ok })).resolves.toEqual({ mode: "test-db" });
    expect(ok).toHaveBeenCalledWith(`${TEST}/auth/v1/health`, expect.anything());
  });
  it("연결이 안 되거나 서버 오류면 '일시정지됐을 수 있음' 안내", async () => {
    const down = vi.fn(async () => { throw new TypeError("getaddrinfo ENOTFOUND"); });
    await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: TEST, PROD_SUPABASE_URL: PROD }, fetchImpl: down })).rejects.toThrow("일시정지됐을 수 있음");
    const error = vi.fn(async () => new Response("", { status: 503 }));
    await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: TEST, PROD_SUPABASE_URL: PROD }, fetchImpl: error })).rejects.toThrow("일시정지됐을 수 있음");
  });
  it("주소 끝에 /rest/v1/ 같은 경로가 붙으면 연결 전에 멈춘다", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: `${TEST}/rest/v1/`, PROD_SUPABASE_URL: PROD }, fetchImpl })).rejects.toThrow("경로");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it("인증 서버가 404·401이면 주소·키 확인을 안내하고 멈춘다", async () => {
    for (const status of [404, 401]) {
      const fetchImpl = vi.fn(async () => new Response("", { status }));
      await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: TEST, PROD_SUPABASE_URL: PROD }, fetchImpl })).rejects.toThrow(`응답 ${status}`);
    }
  });
  it("주소 형식이 틀리면 멈추고 값은 메시지에 넣지 않는다", async () => {
    await expect(assertTestDatabase({ env: { NEXT_PUBLIC_SUPABASE_URL: "not a url secret-ish", PROD_SUPABASE_URL: PROD }, fetchImpl: ok })).rejects.toThrow(/^(?!.*secret-ish).*형식/);
  });
});
