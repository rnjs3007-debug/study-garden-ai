"use server";

import { revalidatePath } from "next/cache";
import { studentContext } from "@/lib/supabase/server";
import { parseId, parsePlan, parseSpent, type FormState } from "@/lib/pilot-validation";

export async function savePlan(_state: FormState, form: FormData): Promise<FormState> {
  let input;
  let id: string | null;
  try { input = parsePlan(form); id = form.get("id") ? parseId(form.get("id")) : null; }
  catch (error) { return { message: error instanceof Error ? error.message : "입력을 확인해주세요." }; }
  try {
    const { db, user } = await studentContext();
    const query = id
      ? db.from("study_plans").update(input).eq("id", id).eq("student_id", user.id).is("archived_at", null)
      : db.from("study_plans").insert(input);
    const { data, error } = await query.select("id").single();
    if (error || !data) return { message: "저장하지 못했습니다. 로그인 상태를 확인하고 다시 시도해주세요. 입력 내용은 그대로 남아 있습니다." };
    revalidatePath("/plans");
    return { ok: true, message: "계획을 저장했습니다." };
  } catch { return { message: "계획을 저장하지 못했습니다. 로그인과 연결 상태를 확인해주세요." }; }
}

export async function changePlan(_state: FormState, form: FormData): Promise<FormState> {
  let id;
  try { id = parseId(form.get("id")); } catch { return { message: "계획을 다시 선택해주세요." }; }
  const operation = form.get("operation");
  if (!["complete", "undo", "archive"].includes(String(operation))) return { message: "올바르지 않은 요청입니다." };
  if (operation === "archive" && form.get("confirmed") !== "yes") return { message: "목록에서 삭제할 계획인지 확인해주세요." };
  try {
    const { db, user } = await studentContext();
    const changes = operation === "archive" ? { archived_at: new Date().toISOString() } : { completed: operation === "complete" };
    const { data, error } = await db.from("study_plans").update(changes).eq("id", id).eq("student_id", user.id).is("archived_at", null).select("id").single();
    if (error || !data) return { message: "변경하지 못했습니다. 새로고침 후 다시 시도해주세요." };
    revalidatePath("/plans");
    revalidatePath("/garden");
    revalidatePath("/");
    return { ok: true, message: operation === "archive" ? "계획을 목록에서 삭제했습니다." : "완료 상태를 저장했습니다." };
  } catch { return { message: "변경하지 못했습니다. 로그인과 연결 상태를 확인해주세요." }; }
}

export async function saveSpent(_state: FormState, form: FormData): Promise<FormState> {
  let id: string;
  let spent: number | null;
  try { id = parseId(form.get("id")); spent = parseSpent(form); }
  catch (error) { return { message: error instanceof Error ? error.message : "입력을 확인해주세요." }; }
  try {
    const { db, user } = await studentContext();
    const { data, error } = await db.from("study_plans").update({ spent_minutes: spent }).eq("id", id).eq("student_id", user.id).is("archived_at", null).select("id").single();
    if (error || !data) return { message: "저장하지 못했습니다. 새로고침 후 다시 시도해주세요." };
    revalidatePath("/plans");
    return { ok: true, message: spent === null ? "직접 적은 시간을 지웠어요." : "걸린 시간을 저장했어요." };
  } catch { return { message: "저장하지 못했습니다. 로그인과 연결 상태를 확인해주세요." }; }
}
