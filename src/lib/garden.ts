export const MAX_FOCUS_SECONDS = 4 * 60 * 60;
export type FocusSession = { id: string; plan_id: string | null; status: "running" | "paused" | "ended"; elapsed_seconds: number; running_since: string | null; started_at: string; ended_at: string | null };
export type GardenState = { session: FocusSession | null; totalSeconds: number; presentCount: number; sharing: boolean; serverNow: string };
export type GardenCommand = "status" | "start" | "pause" | "resume" | "end" | "presence";
export function focusSeconds(session: FocusSession | null, now: number): number {
  if (!session) return 0;
  const extra = session.status === "running" && session.running_since ? Math.max(0, Math.floor((now - Date.parse(session.running_since)) / 1000)) : 0;
  return Math.min(MAX_FOCUS_SECONDS, session.elapsed_seconds + extra);
}
// 2026-12-08 사용자 결정: 한 번의 집중이 4시간 상한에 닿으면 정원 화면이 기존 '공부 마치고 저장'(end)을 자동으로 부른다.
// 페이지가 닫혀 있던 동안 4시간이 지났다면 다음에 정원을 열 때 저장된다(서버는 원래대로 4시간에서 자른다).
export function shouldAutoSave(session: FocusSession | null, seconds: number): session is FocusSession {
  return session !== null && session.status !== "ended" && seconds >= MAX_FOCUS_SECONDS;
}
// 2026-11-13 사용자 결정: 누적 집중 30분마다 한 단계(씨앗→새싹→잎→꽃봉오리),
// 2시간(4단계)을 채우면 꽃이 피어 화단에 한 송이 심기고 새 씨앗부터 다시 자란다(화단 배치는 garden-beds.ts).
export const GROWTH_STEP_SECONDS = 30 * 60;
export const STAGES_PER_FLOWER = 4;
export function growth(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const level = Math.floor(safe / GROWTH_STEP_SECONDS);
  const within = safe % GROWTH_STEP_SECONDS;
  return {
    level,
    stage: level % STAGES_PER_FLOWER,
    flowers: Math.floor(level / STAGES_PER_FLOWER),
    progress: Math.floor((within * 100) / GROWTH_STEP_SECONDS),
    minutesToNext: Math.ceil((GROWTH_STEP_SECONDS - within) / 60),
  };
}
export function formatFocus(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(value / 3600)).padStart(2, "0")}:${String(Math.floor(value % 3600 / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}
