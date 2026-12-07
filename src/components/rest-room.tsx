"use client";
// 쉼터: 숨 고르기 · 응원 카드 · 걱정 날려보내기. 서버 요청·저장이 전혀 없는 화면 전용 기능이다.
// 학생 상태를 판단하거나 진단하는 문구는 넣지 않는다.
import { useEffect, useRef, useState } from "react";
import { BREATH_TOTAL_SECONDS, breathPhase, pickRestCard, REST_CATEGORIES, type RestCard, type RestCategory } from "@/lib/rest-cards";

type Mode = "breath" | "cards" | "worry";
const MODES: { key: Mode; label: string }[] = [
  { key: "breath", label: "1분 숨 고르기" },
  { key: "cards", label: "응원 카드 뽑기" },
  { key: "worry", label: "걱정 날려보내기" },
];

function Breath() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (startedAt === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [startedAt]);
  const phase = startedAt === null ? null : breathPhase(now - startedAt);
  const running = phase !== null && !phase.done;
  const open = running && phase.inhale;
  return <div className="rest-breath">
    <div className={`rest-flower${open ? " is-open" : ""}${running ? " is-running" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <g className="rest-petals">{[0, 60, 120, 180, 240, 300].map(angle => <ellipse key={angle} className="rest-petal" cx="100" cy="62" rx="24" ry="40" transform={`rotate(${angle} 100 100)`} />)}</g>
        <circle cx="100" cy="100" r="22" className="rest-flower-heart" />
      </svg>
    </div>
    <p className="rest-breath-cue" aria-live="polite">{phase === null ? "준비되면 시작을 눌러요" : phase.done ? "잘했어요. 한 번 더 할까요?" : phase.inhale ? "천천히 들이쉬어요" : "천천히 내쉬어요"}</p>
    <p className="muted">{running ? `${phase.secondsLeftInPhase}초 · 남은 시간 ${Math.floor(phase.remaining / 60)}:${String(phase.remaining % 60).padStart(2, "0")}` : `꽃이 피면 들이쉬고(4초), 오므라들면 내쉬어요(6초). 모두 ${BREATH_TOTAL_SECONDS / 60}분이에요.`}</p>
    {running ? <button type="button" className="secondary" onClick={() => setStartedAt(null)}>그만하기</button>
      : <button type="button" onClick={() => { const t = Date.now(); setNow(t); setStartedAt(t); }}>{phase?.done ? "한 번 더" : "시작"}</button>}
  </div>;
}

function Cards() {
  const [filter, setFilter] = useState<RestCategory | "all">("all");
  const [card, setCard] = useState<RestCard>(() => pickRestCard("all", null, () => 0));
  const [flip, setFlip] = useState(0);
  const draw = (next: RestCategory | "all") => { setCard(previous => pickRestCard(next, previous.text)); setFlip(value => value + 1); };
  const title = REST_CATEGORIES.find(item => item.key === card.category)?.title;
  return <div className="rest-cards">
    <div className="rest-chips" role="group" aria-label="상황 고르기">
      {[{ key: "all" as const, label: "전체" }, ...REST_CATEGORIES].map(item => <button key={item.key} type="button" aria-pressed={filter === item.key} onClick={() => { setFilter(item.key); draw(item.key); }}>{item.label}</button>)}
    </div>
    <figure key={flip} className="rest-card" aria-live="polite">
      <figcaption>{title}</figcaption>
      <blockquote>{card.text}</blockquote>
    </figure>
    <button type="button" onClick={() => draw(filter)}>다른 카드 뽑기</button>
  </div>;
}

function Worry() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [flights, setFlights] = useState<{ id: number; text: string }[]>([]);
  const [sent, setSent] = useState(false);
  const counter = useRef(0);
  const release = () => {
    if (!text.trim()) { setError("먼저 마음에 걸리는 걸 적어봐요."); return; }
    const id = ++counter.current;
    setFlights(list => [...list, { id, text: text.trim().slice(0, 40) }]);
    setText(""); setError(""); setSent(true);
    // 애니메이션이 끝나면 화면에서도 완전히 지운다(어디에도 남기지 않음).
    window.setTimeout(() => setFlights(list => list.filter(item => item.id !== id)), 2200);
  };
  return <div className="rest-worry">
    <label htmlFor="rest-worry-text">마음에 걸리는 걸 적어봐요</label>
    <textarea id="rest-worry-text" value={text} maxLength={300} rows={4} autoComplete="off" spellCheck={false} placeholder="예: 내일 발표가 걱정돼" onChange={event => { setText(event.target.value); setError(""); setSent(false); }} />
    {error && <p role="alert" className="pilot-message">{error}</p>}
    <p className="rest-private">🔒 적은 내용은 어디에도 저장되거나 보내지지 않아요. 누르면 바로 사라져요.</p>
    <button type="button" onClick={release}>날려보내기 ✈</button>
    <div className="rest-sky" aria-hidden="true">{flights.map(item => <span key={item.id} className="rest-plane"><span className="rest-plane-note">{item.text}</span><span className="rest-plane-icon">✈</span></span>)}</div>
    <p className="muted" role="status">{sent ? "멀리 날아갔어요. 필요하면 몇 번이든 다시 날려도 돼요." : ""}</p>
  </div>;
}

export function RestRoom({ initial = "breath" }: { initial?: Mode }) {
  const [mode, setMode] = useState<Mode>(initial);
  return <>
    <div className="rest-switch" role="tablist" aria-label="쉼터 기능">
      {MODES.map(item => <button key={item.key} type="button" role="tab" aria-selected={mode === item.key} aria-controls="rest-panel" onClick={() => setMode(item.key)}>{item.label}</button>)}
    </div>
    <section id="rest-panel" role="tabpanel" className="pilot-card rest-panel" aria-label={MODES.find(item => item.key === mode)?.label}>
      {mode === "breath" ? <Breath /> : mode === "cards" ? <Cards /> : <Worry />}
    </section>
  </>;
}
