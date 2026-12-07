import "server-only";
import { createClient } from "./server";

export async function supportContext(role: "student" | "admin") {
  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) throw new Error("로그인이 필요합니다.");
  const { data: access, error: accessError } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
  if (accessError || access?.role !== role || access.account_status !== "active") throw new Error("문의를 이용할 수 없습니다.");
  return { db, user };
}
