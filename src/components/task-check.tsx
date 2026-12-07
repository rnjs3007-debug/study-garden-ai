"use client";
// 내 숙제와 선생님 숙제를 같은 모양으로 완료 체크한다. 각각 기존 서버 동작(권한 포함)을 그대로 쓴다.
// 운영 서버는 저장·화면 갱신에 몇 초 걸리므로 누르는 즉시 ✓를 먼저 보여주고(낙관적 표시),
// 저장에 실패하면 원래 상태로 돌아가며 안내 문구를 띄운다.
import { useActionState, useOptimistic } from "react";
import { changePlan } from "@/app/plans/actions";
import { updateHomework } from "@/app/homework/actions";
import type { DayTask } from "@/lib/student-day";

export function TaskCheck({ task }: { task: DayTask }) {
  const [completed, setCompleted] = useOptimistic(task.completed);
  const [state, action, pending] = useActionState(async (previous: { message: string; ok?: boolean }, form: FormData) => {
    setCompleted(!task.completed);
    try { return task.kind === "plan" ? await changePlan(previous, form) : await updateHomework(previous, form); }
    catch { return { ok: false, message: "저장하지 못했어요. 새로고침 후 다시 눌러주세요." }; }
  }, { message: "" });
  if (task.readonly) return <span className="today-check is-readonly" aria-label={`${task.title} ${task.completed ? "완료됨" : "완료 전"} · 보기만 가능`} title="보관된 숙제라 바꿀 수 없어요">{task.completed ? "✓" : ""}</span>;
  return <form action={action} className="task-check">
    <input type="hidden" name="id" value={task.id} />
    <input type="hidden" name={task.kind === "plan" ? "operation" : "action"} value={task.completed ? "undo" : "complete"} />
    <button type="submit" disabled={pending} data-done={completed} className={`today-check${pending ? " is-pending" : ""}`} aria-label={`${task.title} ${completed ? "완료 취소" : "완료 표시"}`}>{completed ? "✓" : ""}</button>
    {!pending && !state.ok && state.message && <span role="alert" className="task-check-error">{state.message}</span>}
  </form>;
}
