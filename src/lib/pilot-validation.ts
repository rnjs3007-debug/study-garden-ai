export const SUBJECTS = ["국어", "수학", "영어", "사회", "과학", "기타"] as const;
// 과목 칸은 기본 6과목을 추천하되 학원·과외 이름(1~30자) 자유 입력을 허용한다(2026-11-12).
export const SUBJECT_MAX = 30;
export type PlanInput = { title: string; subject: string; target_date: string; minutes: number | null };
export type FormState = { message: string; ok?: boolean };

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "2000-01-01" || value > "2100-12-31") return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parsePlan(form: FormData): PlanInput {
  const title = String(form.get("title") ?? "").trim();
  const subject = String(form.get("subject") ?? "").trim().replace(/\s+/g, " ");
  const target_date = String(form.get("target_date") ?? "");
  const rawMinutes = String(form.get("minutes") ?? "");
  const minutes = Number(rawMinutes);
  if (!title || title.length > 120) throw new Error("공부 내용은 1~120자로 입력해주세요.");
  if (!subject || subject.length > SUBJECT_MAX) throw new Error(`과목이나 학원 이름을 1~${SUBJECT_MAX}자로 입력해주세요.`);
  if (!validDate(target_date)) throw new Error("올바른 날짜를 선택해주세요.");
  if (rawMinutes.trim() === "") return { title, subject, target_date, minutes: null };
  if (!/^\d+$/.test(rawMinutes) || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) throw new Error("예상 시간은 비워두거나 1~1440분의 정수로 입력해주세요.");
  return { title, subject, target_date, minutes };
}

// 정원 타이머 밖(학원·과외 등)에서 걸린 시간을 학생이 직접 적는다. 비우면 null(지움).
export function parseSpent(form: FormData): number | null {
  const raw = String(form.get("spent_minutes") ?? "").trim();
  if (raw === "") return null;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isInteger(value) || value < 1 || value > 1440) throw new Error("걸린 시간은 비워두거나 1~1440분의 정수로 입력해주세요.");
  return value;
}

export function parseId(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) throw new Error("계획을 다시 선택해주세요.");
  return value;
}

export function parseEmail(value: FormDataEntryValue | null) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("메일을 받을 수 있는 이메일 주소를 입력해주세요.");
  return email;
}

export function parsePassword(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || value.length < 12 || value.length > 128) throw new Error("비밀번호는 12~128자로 입력해주세요.");
  return value;
}

export function todaySeoul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
