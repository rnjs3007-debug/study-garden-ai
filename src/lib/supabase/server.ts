import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function createClient() {
  const config = supabaseConfig();
  if (!config) throw new Error("로그인 서비스를 준비 중입니다.");
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        try { values.forEach(({ name, value, options }) => store.set(name, value, options)); }
        catch { /* Server Components cannot write cookies; proxy refreshes them. */ }
      },
    },
  });
}

export async function studentContext() {
  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) throw new Error("로그인이 필요합니다. 다시 로그인해주세요.");
  const { data: access, error: accessError } = await db.from("account_access").select("role, account_status").eq("user_id", user.id).single();
  if (accessError || access?.role !== "student" || access.account_status !== "active") throw new Error("현재 계정은 계획을 이용할 수 없습니다. 운영자에게 문의해주세요.");
  return { db, user };
}

/**
 * 학생이 앱 화면을 열었다는 '오늘 접속' 표시만 남긴다(2026-11-12 사용자 승인 범위).
 * 서버 함수가 5분 안의 반복 요청은 무시하고 마지막 시각 1개만 보관한다.
 * 화면을 켜둔 시간은 추적하지 않으며, 실패해도 학생 화면에는 영향을 주지 않는다.
 */
export async function touchStudentSeen(db: Awaited<ReturnType<typeof createClient>>) {
  try { await db.rpc("student_touch_seen"); } catch { /* 접속 표시는 부가 정보다. */ }
}
