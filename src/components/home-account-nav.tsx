import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { LogoutButton } from "./plan-forms";

export async function HomeAccountNav() {
  let signedIn = false;
  let role: "student" | "admin" | "teacher" | null = null;
  let unavailable = false;
  if (supabaseConfig()) {
    try {
      const db = await createClient();
      const { data: { user }, error: authError } = await db.auth.getUser();
      signedIn = Boolean(user);
      if (authError) {
        unavailable = authError.name !== "AuthSessionMissingError";
      } else if (user) {
        const { data: access, error } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
        if (!error && access?.account_status === "active" && (access.role === "student" || access.role === "admin" || access.role === "teacher")) role = access.role;
        else unavailable = true;
      }
    } catch { unavailable = true; }
  }
  return <nav className="home-account-nav" aria-label="홈 계정 메뉴">
    {role === "admin" && <Link href="/admin/support">문의 관리</Link>}
    {role === "student" && <><Link href="/plans">내 알림장</Link><Link href="/garden">공부정원</Link><Link href="/homework">선생님 숙제</Link><Link href="/support">내 문의</Link></>}
    {role === "teacher" && <Link href="/teacher">선생님 알림장</Link>}
    {unavailable && <><span className="home-account-notice">계정 상태를 확인할 수 없거나 이용이 제한되어 있습니다.</span><Link href="/help">도움 안내</Link></>}
    {!signedIn && <Link href="/login">로그인</Link>}
    {signedIn && <LogoutButton />}
  </nav>;
}
