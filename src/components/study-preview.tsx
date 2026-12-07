"use client";

import { useState } from "react";
import { summarizeStudy, type StudyItem } from "@/lib/study-summary";

const examples: StudyItem[] = [
  { id: "math", subject: "수학", title: "수학 II 문제집 45~50페이지", minutes: 40, completed: false },
  { id: "english", subject: "영어", title: "영어 단어 30개 복습하기", minutes: 20, completed: false },
  { id: "science", subject: "과학", title: "지난 수업 핵심 개념 정리", minutes: 30, completed: false },
];

export function StudyPreview() {
  const [items, setItems] = useState(examples);
  const summary = summarizeStudy(items);

  return (
    <section className="plan-panel" id="plans" aria-labelledby="plans-heading">
      <div className="section-heading">
        <div><p className="eyebrow">ONE STEP AT A TIME</p><h2 id="plans-heading">오늘의 작은 목표</h2></div>
        <span className="tag">체험용 계획</span>
      </div>
      <p className="demo-banner" role="note">🧪 체험용 화면이에요. 여기서 체크한 내용은 저장되지 않고, 새로고침하면 처음으로 돌아가요.</p>
      <p className="muted">완료한 공부를 체크해 보세요. 작은 성취부터 시작해요.</p>
      <div className="progress-copy" role="status" aria-live="polite">
        <span>{summary.total}개 중 <strong>{summary.completed}개 완료</strong></span><strong>{summary.percent}%</strong>
      </div>
      <progress aria-label="계획 완료율" value={summary.percent} max={100} />
      <ul className="plan-list">
        {items.map((item) => (
          <li key={item.id} className={item.completed ? "completed" : ""}>
            <label>
              <input type="checkbox" checked={item.completed} onChange={() => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, completed: !entry.completed } : entry))} />
              <span className="plan-text"><span className="subject">{item.subject} <span>· 직접 세운 계획</span></span><span className="plan-title">{item.title}</span></span>
              <span className="minutes">{item.minutes}분</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="plan-footer"><span>예상 공부 시간 {summary.plannedMinutes}분</span><button type="button" onClick={() => setItems(examples)}>체험 초기화</button></div>
    </section>
  );
}
