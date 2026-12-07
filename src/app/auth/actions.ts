"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { siteOrigin } from "@/lib/supabase/config";
import { parseEmail, parsePassword, type FormState } from "@/lib/pilot-validation";

const unavailable = "요청을 처리하지 못했습니다. 잠시 후 다시 시도해주세요. 반복되면 운영자에게 문의해주세요.";
const emailNotice = "입력한 주소로 안내를 받을 수 있다면 메일이 발송됩니다. 받은 편지함과 스팸함을 확인해주세요. 메일이 늦으면 잠시 후 다시 시도해주세요.";

export async function login(_state: FormState, form: FormData): Promise<FormState> {
  let success = false;
  try {
    const email = parseEmail(form.get("email"));
    const password = String(form.get("password") ?? "");
    if (!password || password.length > 128) return { message: "이메일과 비밀번호를 확인해주세요." };
    const db = await createClient();
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) return { message: "로그인하지 못했습니다. 이메일·비밀번호와 가입 확인 메일을 확인해주세요. 비밀번호를 변경했다면 새 비밀번호를 입력해주세요." };
    success = true;
  } catch { return { message: unavailable }; }
  if (success) redirect("/plans");
  return { message: unavailable };
}

export async function signup(_state: FormState, form: FormData): Promise<FormState> {
  let email: string;
  let password: string;
  try {
    email = parseEmail(form.get("email"));
    password = parsePassword(form.get("password"));
    if (password !== form.get("password_confirmation")) return { message: "비밀번호 확인이 일치하지 않습니다." };
  } catch (error) { return { message: error instanceof Error ? error.message : "입력을 확인해주세요." }; }
  try {
    const db = await createClient();
    const { error } = await db.auth.signUp({ email, password, options: { emailRedirectTo: `${siteOrigin()}/auth/confirm` } });
    if (error && error.status === 429) return { message: "메일 요청이 많습니다. 잠시 후 다시 시도해주세요." };
    // Do not reveal whether the email belongs to an existing account.
    if (error) return { message: "가입 요청을 처리하지 못했습니다. 담당 선생님에게 가입할 이메일이 허용되었는지 확인해주세요. 이미 가입했다면 로그인하거나 비밀번호 찾기를 이용해주세요. 계속 실패하면 잠시 후 다시 시도해주세요." };
    return { ok: true, message: emailNotice };
  } catch { return { message: unavailable }; }
}

export async function forgotPassword(_state: FormState, form: FormData): Promise<FormState> {
  let email: string;
  try { email = parseEmail(form.get("email")); }
  catch (error) { return { message: error instanceof Error ? error.message : "이메일을 확인해주세요." }; }
  try {
    const db = await createClient();
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${siteOrigin()}/reset-password` });
    if (error?.status === 429) return { message: "메일 요청이 많습니다. 잠시 후 다시 시도해주세요." };
    if (error) return { message: unavailable };
    return { ok: true, message: emailNotice };
  } catch { return { message: unavailable }; }
}

export async function resetPassword(_state: FormState, form: FormData): Promise<FormState> {
  let password: string;
  try {
    password = parsePassword(form.get("password"));
    if (password !== form.get("password_confirmation")) return { message: "비밀번호 확인이 일치하지 않습니다." };
  } catch (error) { return { message: error instanceof Error ? error.message : "입력을 확인해주세요." }; }
  try {
    const db = await createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) return { message: "복구 링크가 만료되었거나 로그인되지 않았습니다. 새 복구 메일을 요청해주세요." };
    const { error } = await db.auth.updateUser({ password });
    if (error?.code === "same_password") return { message: "기존 비밀번호와 같습니다. 다른 새 비밀번호를 입력해주세요." };
    if (error) return { message: unavailable };
    return { ok: true, message: "비밀번호를 변경했습니다. 새 비밀번호를 안전하게 보관해주세요." };
  } catch { return { message: unavailable }; }
}

export async function logout(): Promise<FormState> {
  try {
    const db = await createClient();
    const { error } = await db.auth.signOut();
    if (error) return { message: "로그아웃하지 못했습니다. 다시 시도해주세요." };
  } catch { return { message: unavailable }; }
  redirect("/login");
}
