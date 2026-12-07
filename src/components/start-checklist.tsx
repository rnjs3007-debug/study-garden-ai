"use client";
// '처음 시작하기' 따라하기 카드. 체크는 서버가 본인 기록으로 판단해 넘겨준다(DB 변경 없음).
// 셋 다 끝나면 '준비 끝'을 보여주고, 닫으면 이 기기에서만 숨긴다(브라우저 저장).
import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "study-garden:start-card-closed";
const STEPS = [
  { key: "wrote", label: "알림장에 숙제 하나 적기", href: "/plans#new-plan", go: "적으러 가기" },
  { key: "timer", label: "정원에서 타이머 켜보기", href: "/garden", go: "정원 가기" },
  { key: "checked", label: "끝낸 숙제 완료 체크하기", href: "/plans", go: "체크하러 가기" },
] as const;

export function StartChecklist({ steps }: { steps: Record<(typeof STEPS)[number]["key"], boolean> }) {
  const [closed, setClosed] = useState(false);
  const done = STEPS.filter(step => steps[step.key]).length;
  const ready = done === STEPS.length;
  useEffect(() => {
    if (!ready) return;
    try { if (window.localStorage.getItem(KEY) === "1") { const timer = window.setTimeout(() => setClosed(true), 0); return () => window.clearTimeout(timer); } } catch { /* 저장소를 못 쓰면 카드를 계속 보여준다 */ }
  }, [ready]);
  if (closed) return null;
  return <section className="pilot-card start-card" aria-labelledby="start-title">
    <div className="start-head"><h2 id="start-title">{ready ? "준비 끝! 🎉" : "처음 시작하기"}</h2><span className="muted">{done}/3</span></div>
    {ready ? <p>이제 매일 알림장에 적고, 정원에서 공부하고, 끝나면 체크하면 돼요.</p> : <p className="muted">세 가지만 따라 해보세요. 해보면 저절로 체크돼요.</p>}
    <ol className="start-steps">{STEPS.map((step, index) => <li key={step.key} className={steps[step.key] ? "is-done" : ""}>
      <span className="start-mark" aria-hidden="true">{steps[step.key] ? "✓" : index + 1}</span>
      <span className="start-label">{step.label}<span className="sr-only">{steps[step.key] ? " (완료)" : " (아직)"}</span></span>
      {!steps[step.key] && <Link className="start-go" href={step.href}>{step.go}</Link>}
    </li>)}</ol>
    <p className="start-privacy">🔒 선생님은 오늘 접속 여부와 공부 시간만 볼 수 있어요.</p>
    {ready && <button type="button" className="secondary start-close" onClick={() => { try { window.localStorage.setItem(KEY, "1"); } catch { /* 이번 화면에서만 닫힌다 */ } setClosed(true); }}>카드 닫기</button>}
  </section>;
}
