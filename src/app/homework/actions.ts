"use server";
import { revalidatePath } from "next/cache";
import { homeworkContext } from "@/lib/homework-server";
import { parseStudentRegistration, parseHomework, parseHomeworkAction, parseReview } from "@/lib/homework-validation";
import { parseId, type FormState } from "@/lib/pilot-validation";

export type HomeworkState = FormState;
const failure = "저장하지 못했습니다. 학생 등록·계정 상태를 확인해주세요. DB 준비 중이거나 상태가 바뀌었을 수 있습니다. 새로고침 후 확인해주세요.";
function refresh() { for (const path of ["/homework", "/teacher", "/plans", "/garden", "/"]) revalidatePath(path); }
export async function registerStudent(_state: HomeworkState, form: FormData): Promise<HomeworkState> {
  let input; try { input = parseStudentRegistration(form); } catch (e) { return { message: (e as Error).message }; }
  try {
    const { db } = await homeworkContext("teacher");
    const { data, error } = await db.rpc("homework_register_email", input);
    if (error || !["linked", "waiting"].includes(data)) return { message: failure };
    refresh();
    return { ok: true, message: data === "linked" ? "학생을 등록했습니다. 바로 숙제를 등록할 수 있습니다." : "이메일을 등록했습니다. 학생이 같은 이메일로 가입·인증하면 자동으로 연결됩니다." };
  } catch { return { message: failure }; }
}
export async function cancelStudentRegistration(_state: HomeworkState, form: FormData): Promise<HomeworkState> {
  try {
    const { db } = await homeworkContext("teacher");
    const { error } = await db.rpc("homework_cancel_email", { p_id: parseId(form.get("id")) });
    if (error) return { message: failure };
    refresh(); return { ok: true, message: "가입 대기 등록을 취소했습니다." };
  } catch { return { message: failure }; }
}
export async function changeConnection(_state: HomeworkState, form: FormData): Promise<HomeworkState> {
  try {
    const role = parseHomeworkAction(form.get("role"), ["student", "teacher"]) as "student" | "teacher";
    const input = { p_id: parseId(form.get("id")), p_action: parseHomeworkAction(form.get("action"), ["revoke"]) };
    const { db } = await homeworkContext(role);
    const { error } = await db.rpc("homework_link_action", input); if (error) return { message: failure };
    refresh(); return { ok: true, message: "연결 상태를 변경했습니다." };
  } catch { return { message: failure }; }
}
export async function assignHomework(_state: HomeworkState, form: FormData): Promise<HomeworkState> {
  let input; try { input = parseHomework(form); } catch (e) { return { message: (e as Error).message }; }
  try { const { db } = await homeworkContext("teacher"); const { error } = await db.rpc("homework_assign", input); if (error) return { message: failure }; refresh(); return { ok: true, message: "숙제를 등록했습니다. 학생 알림장에 표시됩니다." }; } catch { return { message: failure }; }
}
export async function updateHomework(_state: HomeworkState, form: FormData): Promise<HomeworkState> {
  try {
    const { db } = await homeworkContext("student");
    const { error } = await db.rpc("homework_progress", { p_id: parseId(form.get("id")), p_action: parseHomeworkAction(form.get("action"), ["read", "complete", "undo"]) });
    if (error) return { message: failure }; refresh(); return { ok: true, message: "숙제 상태를 저장했습니다." };
  } catch { return { message: failure }; }
}
export async function reviewHomework(_state: HomeworkState, form: FormData): Promise<HomeworkState> {
  let input; try { input = parseReview(form); } catch (e) { return { message: (e as Error).message }; }
  try { const { db } = await homeworkContext("teacher"); const { error } = await db.rpc("homework_review", input); if (error) return { message: failure }; refresh(); return { ok: true, message: "선생님 확인과 피드백을 저장했습니다." }; } catch { return { message: failure }; }
}
export async function archiveHomework(_state: HomeworkState, form: FormData): Promise<HomeworkState> {
  try { const { db } = await homeworkContext("teacher"); const { error } = await db.rpc("homework_archive", { p_id: parseId(form.get("id")) }); if (error) return { message: failure }; refresh(); return { ok: true, message: "숙제를 보관했습니다. 학생 기록은 유지됩니다." }; } catch { return { message: failure }; }
}
