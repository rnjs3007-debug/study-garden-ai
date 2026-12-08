"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gardenCommand } from "@/app/garden/actions";
import { LibraryScene } from "@/components/library-scene";
import { GardenHills, plantTitle } from "@/components/garden-hills";
import { GardenToday } from "@/components/garden-today";
import type { DayTask } from "@/lib/student-day";
import { cheerFor } from "@/lib/cheers";
import { focusSeconds, formatFocus, growth, MAX_FOCUS_SECONDS, shouldAutoSave, type GardenCommand, type GardenState } from "@/lib/garden";
import { AUTO_PAUSE_KEY, isRunning, sendPauseBeacon, shouldResumeAfterReload } from "@/lib/garden-autopause";

// 사이트 안 이동으로 정원 화면이 사라질 때 멈추는 예약. 개발 모드(StrictMode)의 '가짜 언마운트 후 즉시 다시 마운트'에서는
// 다시 마운트되면서 이 예약을 취소하므로 멈추지 않는다.
let pendingLeavePause: number | null = null;

export function GardenRoom({ initial, plans, today = [], todayFailed = false }: { initial: GardenState; plans: { id: string; title: string; minutes: number | null }[]; today?: DayTask[]; todayFailed?: boolean }) {
  const [state, setState] = useState(initial);
  const [now, setNow] = useState(Date.parse(initial.serverNow));
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [connection, setConnection] = useState(true);
  const [plan, setPlan] = useState("");
  const [friends, setFriends] = useState(14);
  const baseline = useRef({ server: Date.parse(initial.serverNow), local: 0 });
  const busy = useRef(false);
  const startId = useRef<string | null>(null);
  const run = useCallback(async (command: GardenCommand, session: string | null = null, selectedPlan: string | null = null, visible: boolean | null = null, quiet = false, doneMessage = ""): Promise<boolean | null> => {
    // null = 다른 요청이 진행 중이라 이번 요청은 보내지 않음, true/false = 보낸 요청의 성공 여부.
    if (busy.current) return null;
    busy.current = true;
    // Heartbeats share the same request lock: disable user controls while they run too.
    setPending(true);
    try {
      const result = await gardenCommand(command, session, selectedPlan, visible);
      if (!result.data) { setConnection(false); setMessage(result.error ?? "연결 상태를 확인해주세요."); return false; }
      setState(result.data);
      baseline.current = { server: Date.parse(result.data.serverNow), local: performance.now() };
      setNow(baseline.current.server);
      setConnection(true);
      if (doneMessage) setMessage(doneMessage);
      else if (!quiet) setMessage(command === "end" ? "공부 시간을 저장했어요. 오늘의 노력이 정원에 쌓였어요." : "저장된 상태를 확인했어요.");
      // A lost start response can be recovered by status/heartbeat. Once that exact
      // session is confirmed, the next new session must receive a fresh retry key.
      if (command === "start" || (startId.current !== null && result.data.session?.id === startId.current)) startId.current = null;
      return true;
    } catch {
      setConnection(false);
      setMessage("연결이 끊겨 결과를 확인하지 못했어요. 상태 새로고침 후 다시 시도해주세요.");
      return false;
    } finally { busy.current = false; setPending(false); }
  }, []);
  useEffect(() => {
    baseline.current.local = performance.now();
    const tick = window.setInterval(() => setNow(baseline.current.server + performance.now() - baseline.current.local), 1000);
    const decorate = window.setInterval(() => setFriends(10 + Math.floor(Date.now() / 60000) % 11), 60000);
    return () => { window.clearInterval(tick); window.clearInterval(decorate); };
  }, []);
  // 최신 세션을 이벤트 처리기에서 읽기 위한 참조.
  const sessionRef = useRef(state.session);
  useEffect(() => { sessionRef.current = state.session; }, [state.session]);
  useEffect(() => {
    if (pendingLeavePause !== null) { window.clearTimeout(pendingLeavePause); pendingLeavePause = null; }
    // 페이지를 닫거나 사이트 밖으로 나갈 때(pagehide): 진행 중이면 일시정지 요청을 보낸다.
    // 휴대폰 잠금·앱 전환은 visibilitychange만 발생하므로 여기에 해당하지 않는다.
    const onPageHide = () => {
      const session = sessionRef.current;
      if (!isRunning(session)) return;
      try { window.sessionStorage.setItem(AUTO_PAUSE_KEY, session.id); } catch { /* 표시를 못 남기면 새로고침 후 수동으로 다시 집중 */ }
      sendPauseBeacon(session.id);
    };
    window.addEventListener("pagehide", onPageHide);
    // 새로고침으로 다시 열렸다면, 닫힐 때 자동으로 멈춘 그 세션만 이어서 시작한다.
    let marker: string | null = null;
    try { marker = window.sessionStorage.getItem(AUTO_PAUSE_KEY); window.sessionStorage.removeItem(AUTO_PAUSE_KEY); } catch { marker = null; }
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    let resumeTimer: number | null = null;
    if (marker && navigation?.type === "reload") {
      // 닫힐 때 보낸 일시정지 요청이 먼저 처리되도록 잠깐 기다린 뒤 서버 상태를 확인한다.
      resumeTimer = window.setTimeout(async () => {
        const result = await gardenCommand("status");
        if (result.data && shouldResumeAfterReload("reload", marker, result.data.session)) void run("resume", marker, null, null, true);
        else if (result.data) setState(result.data);
      }, 1500);
    }
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (resumeTimer !== null) window.clearTimeout(resumeTimer);
      // 사이트 안 다른 화면으로 이동해 정원 화면이 사라지면 일시정지한다.
      const session = sessionRef.current;
      if (isRunning(session)) pendingLeavePause = window.setTimeout(() => { pendingLeavePause = null; void gardenCommand("pause", session.id); }, 0);
    };
  }, [run]);
  useEffect(() => {
    // 익명 참여 표시는 화면에서 제거했다. 예전에 켜 둔 설정은 정원 진입 시 한 번 끄고,
    // 다시 켜는 경로나 주기적 heartbeat는 두지 않는다(기본 비공개).
    if (!initial.sharing) return;
    const optOut = window.setTimeout(() => void run("presence", null, null, false, true), 0);
    return () => window.clearTimeout(optOut);
  }, [initial.sharing, run]);
  const seconds = focusSeconds(state.session, now);
  // 4시간 상한에 닿은 세션은 한 번만 자동 저장한다. 다른 요청과 겹쳐 못 보냈으면(null) 다음 초에 다시 시도한다.
  const autoSaved = useRef<string | null>(null);
  const autoSaveId = !pending && shouldAutoSave(state.session, seconds) ? state.session!.id : null;
  useEffect(() => {
    if (autoSaveId === null || autoSaved.current === autoSaveId) return;
    autoSaved.current = autoSaveId;
    let fired = false;
    const timer = window.setTimeout(() => {
      fired = true;
      void run("end", autoSaveId, null, null, true, "4시간을 채워서 자동으로 저장했어요. 오늘의 노력이 정원에 쌓였어요.").then((sent) => { if (sent === null) autoSaved.current = null; });
    }, 0);
    // 보내기 전에 취소되면(개발 모드의 두 번 실행 등) 다음 실행에서 다시 보낼 수 있게 표시를 지운다.
    return () => { window.clearTimeout(timer); if (!fired) autoSaved.current = null; };
  }, [autoSaveId, run]);
  const plant = growth(state.totalSeconds + seconds);
  const realSeats = Math.min(40, state.presentCount);
  const virtualSeats = Math.min(friends, 40 - realSeats);
  // 완료·삭제되어 목록에서 빠진 항목은 선택에서도 자동으로 뺀다.
  const picked = plans.some((item) => item.id === plan) ? plan : "";
  const selected = plans.find((item) => item.id === (state.session?.plan_id ?? picked));
  return <>
    <section className="garden-welcome"><div><p className="garden-eyebrow">작은 집중이 자라는 곳</p><h1>나의 공부정원</h1><p>오늘도 나만의 속도로, 한 걸음씩 자라요.</p></div><div className="garden-welcome-side"><span className="garden-sound">무음 모드 · 소리 없이 편안하게</span><Link className="garden-rest-chip" href="/rest">🌿 쉼터</Link></div></section>
    <GardenToday tasks={today} failed={todayFailed} canPick={!state.session && !pending} picked={picked} onPick={(id) => setPlan(current => current === id ? "" : id)} />
    <div className="garden-layout">
      <section className="pilot-card garden-timer"><p className="garden-eyebrow">지금, 나에게 집중</p><h2>{state.session ? state.session.status === "running" ? "공부하고 있어요" : "잠깐 쉬어가요" : "작은 집중을 시작해요"}</h2>
        {!state.session && <label className="garden-plan-label">함께할 숙제·계획<select value={picked} onChange={(event) => setPlan(event.target.value)} disabled={pending}><option value="">계획 없이 자유 공부</option>{plans.map((item) => <option value={item.id} key={item.id}>{item.title}{item.minutes ? ` · 예상 ${item.minutes}분` : ""}</option>)}</select></label>}
        {selected && <p className="garden-selected">{selected.title}{selected.minutes ? ` · 예상 ${selected.minutes}분` : ""}</p>}
        <p className="garden-clock" aria-label="현재 공부 시간">{formatFocus(seconds)}</p><p className="muted">이번 집중 시간 · 쉬는 시간은 제외해요</p>
        {state.session && <p className="garden-cheer" aria-label="응원 한마디">🌱 {cheerFor(state.session.id, seconds)}</p>}
        <div className="garden-controls">{!state.session ? <button disabled={pending} onClick={() => { startId.current ??= crypto.randomUUID(); void run("start", startId.current, picked || null); }}>공부 시작</button> : <>
          <button disabled={pending || (state.session.status === "paused" && seconds >= MAX_FOCUS_SECONDS)} onClick={() => void run(state.session?.status === "running" ? "pause" : "resume", state.session!.id)}>{state.session.status === "running" ? "잠깐 쉬기" : "다시 집중"}</button>
          <button className="secondary-button" disabled={pending} onClick={() => void run("end", state.session!.id)}>공부 마치고 저장</button>
        </>}</div>
        {state.session?.status === "paused" && <p className="garden-rest-link"><Link href="/rest">쉬는 동안 숨 고르기 해볼까요? →</Link></p>}
        {seconds >= MAX_FOCUS_SECONDS && <p role="status">4시간을 채웠어요. 자동으로 저장하고 있어요.</p>}
        <p role="status" className={connection ? "pilot-success" : "pilot-message"}>{pending ? "기록을 저장하고 있어요…" : message}</p>
        <button className="garden-refresh" disabled={pending} onClick={() => void run("status")}>상태 새로고침</button>
        <p className="garden-footnote">새로고침해도 타이머는 이어져요. 다른 화면으로 가거나 이 페이지를 닫으면 자동으로 ‘쉬기’가 돼요. 화면 잠금이나 다른 앱을 쓰는 동안에는 계속 흘러요(앱을 강제로 닫으면 최대 4시간까지 흐를 수 있어요). 한 번에 4시간을 채우면 자동으로 저장돼요. 타이머 시간은 내가 누른 대로 기록돼요. 선생님은 오늘 접속 여부와 공부 시간만 볼 수 있어요.</p>
      </section>
      <section className="pilot-card garden-plant"><p className="garden-eyebrow">나의 작은 성취</p><h2>{plantTitle(plant.stage, plant.flowers)}</h2>
        <GardenHills flowers={plant.flowers} stage={plant.stage} />
        <p><strong>{Math.floor(state.totalSeconds / 60)}분</strong>의 집중을 저장했어요 · 꽃 {plant.flowers}송이{state.session ? " (지금 공부 중인 시간 포함)" : ""}</p><progress value={plant.progress} max={100} aria-label="다음 성장까지 남은 정도"/><p className="muted">다음 성장까지 {plant.minutesToNext}분 · 30분마다 새싹이 자라고, 2시간이면 꽃으로 피어 화단에 심어져요</p>{state.session && <p className="garden-footnote">지금 공부 중인 시간도 미리 보여줘요. ‘공부 마치고 저장’을 눌러야 식물에 남아요.</p>}
      </section>
    </div>
    <section className="pilot-card garden-community"><div className="section-heading"><div><p className="garden-eyebrow">함께 머무는 정원</p><h2>조용히, 함께 공부해요</h2></div></div>
      <LibraryScene realCount={realSeats} friendCount={virtualSeats} selfIncluded={state.sharing && state.session?.status === "running"} />
    </section>
  </>;
}
