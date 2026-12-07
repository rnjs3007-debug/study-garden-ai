export const SUPPORT_CATEGORIES = ["이용 오류", "계정 삭제 요청", "기타"] as const;
export const SUPPORT_STATUSES = ["접수", "처리 중", "완료"] as const;

function text(value: FormDataEntryValue | null, max: number, label: string) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new Error(`${label}은 1~${max}자로 입력해주세요.`);
  return value.trim();
}
export function supportId(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) throw new Error("문의를 다시 선택해주세요.");
  return value;
}
export function parseTicket(form: FormData) {
  const category = String(form.get("category") ?? "");
  if (!SUPPORT_CATEGORIES.includes(category as typeof SUPPORT_CATEGORIES[number])) throw new Error("문의 분류를 선택해주세요.");
  return { category, title: text(form.get("title"), 100, "제목"), body: text(form.get("body"), 2000, "내용") };
}
export function parseReply(form: FormData) { return { ticket_id: supportId(form.get("ticket_id")), body: text(form.get("body"), 2000, "답변") }; }
export function parseSupportStatus(form: FormData) {
  const id = supportId(form.get("ticket_id"));
  const status = String(form.get("status") ?? "");
  if (!SUPPORT_STATUSES.includes(status as typeof SUPPORT_STATUSES[number])) throw new Error("처리 상태를 선택해주세요.");
  return { id, status };
}
