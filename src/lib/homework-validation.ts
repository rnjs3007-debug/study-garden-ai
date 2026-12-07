import { parseEmail, parseId, validDate } from "./pilot-validation";

export function homeworkText(value: FormDataEntryValue | null, max: number, required = true) {
  const text = typeof value === "string" ? value.trim() : "";
  if ((required && !text) || text.length > max) throw new Error(`내용은 ${required ? 1 : 0}~${max}자로 입력해주세요.`);
  return text;
}
export function parseHomework(form: FormData) {
  const due = String(form.get("due_date") ?? "");
  if (!validDate(due)) throw new Error("마감 날짜를 확인해주세요.");
  return { p_link: parseId(form.get("link_id")), p_title: homeworkText(form.get("title"), 120), p_detail: homeworkText(form.get("detail"), 2000, false), p_due: due };
}
export function parseStudentRegistration(form: FormData) {
  return { p_email: parseEmail(form.get("email")), p_student_label: homeworkText(form.get("student_label"), 40), p_teacher_label: homeworkText(form.get("teacher_label"), 40) };
}
export function parseHomeworkAction(value: FormDataEntryValue | null, allowed: readonly string[]) {
  if (typeof value !== "string" || !allowed.includes(value)) throw new Error("선택한 동작을 확인해주세요.");
  return value;
}
export function parseReview(form: FormData) {
  const raw = String(form.get("version") ?? "");
  const version = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(version) || version > 2147483647) throw new Error("새로고침 후 다시 확인해주세요.");
  return { p_id: parseId(form.get("id")), p_version: version, p_feedback: homeworkText(form.get("feedback"), 2000, false) };
}
export type HomeworkLink = { id: string; teacher_label: string; student_label: string; status: string };
export function homeworkPagination(raw?: string) {
  const page = raw && /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1;
  return { page, from: (page - 1) * 30, to: page * 30 };
}
export type Homework = { id: string; link_id: string; title: string; detail: string; due_date: string; acknowledged_at: string | null; completed_at: string | null; progress_version: number; reviewed_version: number | null; reviewed_at: string | null; feedback: string; archived_at: string | null };
export function homeworkStatus(item: Pick<Homework, "completed_at" | "acknowledged_at" | "progress_version" | "reviewed_version">) {
  if (item.completed_at && item.reviewed_version === item.progress_version) return "선생님 확인 완료";
  if (item.completed_at) return "숙제 완료 · 선생님 확인 전";
  return item.acknowledged_at ? "안내 확인 · 공부 중" : "아직 읽지 않음";
}
