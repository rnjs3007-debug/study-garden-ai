"use server";
import { revalidatePath } from "next/cache";
import { supportContext } from "@/lib/supabase/support";
import { parseTicket, parseReply, parseSupportStatus } from "@/lib/support-validation";
import type { FormState } from "@/lib/pilot-validation";

const failed = "처리하지 못했습니다. 로그인과 연결 상태를 확인해주세요. 문의함을 준비 중일 수도 있습니다. 입력 내용은 이 화면에 남아 있습니다.";
function refresh() { revalidatePath("/support"); revalidatePath("/admin/support"); }
export async function createTicket(_previous: FormState, form: FormData): Promise<FormState> {
  let input;
  try { input = parseTicket(form); } catch (error) { return { message: (error as Error).message }; }
  try {
    const { db } = await supportContext("student");
    const { data, error } = await db.from("support_tickets").insert(input).select("id").single();
    if (error?.code === "P0001") return { message: "하루 새 문의는 5개, 미처리 문의는 10개까지입니다. 기존 문의의 답변을 확인하거나 담당 선생님에게 연락해주세요." };
    if (error || !data) return { message: failed };
    refresh();
    return { ok: true, message: "문의를 접수했습니다. 아래 목록에서 답변을 확인해주세요." };
  } catch { return { message: failed }; }
}
export async function replyTicket(_previous: FormState, form: FormData): Promise<FormState> {
  let input;
  try { input = parseReply(form); } catch (error) { return { message: (error as Error).message }; }
  try {
    const { db } = await supportContext("admin");
    const { data, error } = await db.from("support_replies").insert(input).select("id").single();
    if (error || !data) return { message: failed };
    refresh(); return { ok: true, message: "답변을 등록했습니다." };
  } catch { return { message: failed }; }
}
export async function updateTicketStatus(_previous: FormState, form: FormData): Promise<FormState> {
  let input;
  try { input = parseSupportStatus(form); } catch (error) { return { message: (error as Error).message }; }
  try {
    const { db } = await supportContext("admin");
    const { data, error } = await db.from("support_tickets").update({ status: input.status }).eq("id", input.id).select("id").single();
    if (error?.code === "P0001") return { message: "미처리 문의 한도를 초과하여 다시 열 수 없습니다." };
    if (error || !data) return { message: failed };
    refresh(); return { ok: true, message: "처리 상태를 변경했습니다. 완료 표시는 계정 삭제 완료를 뜻하지 않습니다." };
  } catch { return { message: failed }; }
}
