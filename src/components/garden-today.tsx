"use client";
// '오늘 할 일': 오늘 날짜의 내 숙제 + 오늘 마감 선생님 숙제(📌). 정원과 메인에서 함께 쓴다.
// 정원 타이머 연결('이걸로 공부')은 내 숙제에만 제공한다.
import Link from "next/link";
import type { ReactNode } from "react";
import { TaskCheck } from "@/components/task-check";
import type { DayTask } from "@/lib/student-day";

export type TodayTask = DayTask;

export function GardenToday({ tasks, canPick = false, picked = "", onPick, footer, failed = false }: { tasks: DayTask[]; canPick?: boolean; picked?: string; onPick?: (id: string) => void; footer?: ReactNode; failed?: boolean }) {
  const done = tasks.filter(task => task.completed).length;
  return <section className="pilot-card garden-today" aria-labelledby="garden-today-title">
    <div className="garden-today-head"><h2 id="garden-today-title">오늘 할 일</h2>{tasks.length > 0 && <span className="muted">{tasks.length}개 중 {done}개 완료</span>}</div>
    {failed && <p role="status" className="pilot-message">선생님 숙제를 불러오지 못했어요. 새로고침해주세요.</p>}
    {tasks.length === 0 ? <p className="muted">오늘 할 숙제가 없어요. <Link href="/plans#new-plan">알림장에 적기 →</Link></p>
      : <ul>{tasks.map(task => {
        const isPicked = task.kind === "plan" && picked === task.id;
        return <li key={`${task.kind}:${task.id}`} className={`${task.completed ? "is-done" : ""}${isPicked ? " is-picked" : ""}${task.kind === "teacher" ? " is-teacher" : ""}`}>
          <TaskCheck task={task} />
          <span className="today-text">{task.kind === "teacher" ? <span className="tag teacher-tag">📌선생님</span> : <span className="tag">{task.label}</span>} <span className={task.completed ? "pilot-done" : ""}>{task.title}</span></span>
          {task.kind === "plan" && canPick && onPick && !task.completed && <button type="button" className="today-pick" onClick={() => onPick(task.id)} aria-pressed={isPicked}>{isPicked ? "선택됨" : "이걸로 공부"}</button>}
          {task.kind === "teacher" && <Link className="today-more" href={`/homework?date=${task.date}`}>자세히</Link>}
        </li>;
      })}</ul>}
    {footer}
  </section>;
}
