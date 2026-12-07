// 알림장 주간 보기: 월요일 시작 7일. 날짜는 모두 'YYYY-MM-DD' 문자열(UTC 자정 기준 계산)로 다룬다.
export const DAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"] as const;

function toDate(value: string) { return new Date(`${value}T00:00:00Z`); }
function toText(date: Date) { return date.toISOString().slice(0, 10); }

export function addDays(value: string, days: number) {
  const date = toDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return toText(date);
}

export function weekOf(value: string) {
  const day = toDate(value).getUTCDay();
  const monday = addDays(value, day === 0 ? -6 : 1 - day);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function dayLabel(value: string) {
  const date = toDate(value);
  return { weekday: DAY_NAMES[date.getUTCDay()], day: date.getUTCDate(), month: date.getUTCMonth() + 1 };
}

export function weekTitle(days: readonly string[]) {
  const first = dayLabel(days[0]);
  const last = dayLabel(days[days.length - 1]);
  return first.month === last.month ? `${first.month}월 ${first.day}일 ~ ${last.day}일` : `${first.month}월 ${first.day}일 ~ ${last.month}월 ${last.day}일`;
}
