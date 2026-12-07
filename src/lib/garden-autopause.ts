// 정원 타이머 자동 일시정지 규칙(2026-12-07 사용자 결정).
// - 사이트 안 다른 화면으로 이동하거나 페이지를 닫으면 진행 중 세션을 일시정지한다.
// - 휴대폰 잠금·다른 앱/탭 전환(백그라운드)에는 반응하지 않는다(visibilitychange는 쓰지 않음).
// - 새로고침은 브라우저가 닫기와 구분해 주지 않으므로, 닫힐 때 표시를 남기고
//   다시 열린 이유가 '새로고침'이면 같은 세션을 이어서 시작한다.
import type { FocusSession } from "@/lib/garden";

export const AUTO_PAUSE_KEY = "study-garden:auto-paused";
export const AUTO_PAUSE_URL = "/api/garden/pause";

export function isRunning(session: FocusSession | null | undefined): session is FocusSession {
  return Boolean(session && session.status === "running");
}

/** 새로고침으로 다시 열렸고, 직전에 자동으로 멈춘 바로 그 세션일 때만 이어서 시작한다. */
export function shouldResumeAfterReload(navigationType: string | undefined, marker: string | null, session: FocusSession | null | undefined) {
  return navigationType === "reload" && marker !== null && Boolean(session) && session!.id === marker && session!.status === "paused";
}

/**
 * 브라우저가 페이지를 닫는 중에도 전달되도록 sendBeacon을 쓴다. 쿠키로 본인 확인.
 * 크롬은 sendBeacon의 application/json 본문을 막으므로 text/plain으로 보낸다(서버가 JSON으로 읽음).
 * sendBeacon이 없거나 실패하면 keepalive fetch로 한 번 더 시도한다.
 */
export function sendPauseBeacon(sessionId: string) {
  const payload = JSON.stringify({ session: sessionId });
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function"
      && navigator.sendBeacon(AUTO_PAUSE_URL, new Blob([payload], { type: "text/plain;charset=UTF-8" }))) return true;
  } catch { /* 아래 fetch로 재시도 */ }
  try {
    void fetch(AUTO_PAUSE_URL, { method: "POST", body: payload, keepalive: true, credentials: "same-origin", headers: { "content-type": "text/plain;charset=UTF-8" } }).catch(() => undefined);
    return true;
  } catch { return false; }
}
