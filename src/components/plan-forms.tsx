"use client";

import { useActionState, useOptimistic, useState } from "react";
import { savePlan, changePlan, saveSpent } from "@/app/plans/actions";
import { logout } from "@/app/auth/actions";
import { SUBJECTS, SUBJECT_MAX } from "@/lib/pilot-validation";

export type SavedPlan = { id: string; title: string; subject: string; target_date: string; minutes: number | null; completed: boolean; spent_minutes?: number | null };

/** 학원·과외처럼 정원 타이머 밖에서 걸린 시간을 직접 적는 작은 칸. 비우고 저장하면 지운다. */
export function SpentForm({ plan }: { plan: SavedPlan }) {
  const [value, setValue] = useState(plan.spent_minutes ? String(plan.spent_minutes) : "");
  const [state, action, pending] = useActionState(async (previous: { message: string; ok?: boolean }, form: FormData) => {
    try { return await saveSpent(previous, form); }
    catch { return { ok: false, message: "저장 결과를 확인하지 못했습니다. 새로고침 후 확인해주세요." }; }
  }, { message: "" });
  return <form action={action} onReset={(event) => event.preventDefault()} className="spent-form">
    <input type="hidden" name="id" value={plan.id} />
    <label>걸린 시간<span><input name="spent_minutes" type="number" min={1} max={1440} step={1} inputMode="numeric" value={value} onChange={(event) => setValue(event.target.value)} placeholder="분" aria-label={`${plan.title} 걸린 시간(분)`} />분</span></label>
    <button type="submit" className="secondary" disabled={pending}>{pending ? "…" : "저장"}</button>
    <p role="status" className={state.ok ? "spent-ok" : "pilot-message"}>{state.message}</p>
  </form>;
}

export function PlanForm({ date, plan, subjects = [] }: { date: string; plan?: SavedPlan; subjects?: readonly string[] }) {
  const [title, setTitle] = useState(plan?.title ?? "");
  const [subject, setSubject] = useState(plan?.subject ?? "수학");
  const [targetDate, setDate] = useState(plan?.target_date ?? date);
  const [minutes, setMinutes] = useState(plan ? plan.minutes === null ? "" : String(plan.minutes) : "");
  const listId = `subjects-${plan?.id ?? "new"}`;
  const [state, action, pending] = useActionState(async (previous: { message: string; ok?: boolean }, form: FormData) => {
    try {
      const result = await savePlan(previous, form);
      if (result.ok && !plan) { setTitle(""); setMinutes(""); }
      return result;
    } catch {
      return { ok: false, message: "저장 결과를 확인하지 못했습니다. 입력 내용은 이 화면에 남아 있습니다. 연결을 확인한 뒤, 중복 저장을 피하도록 목록을 확인하고 다시 시도해주세요." };
    }
  }, { message: "" });
  // Keep controlled inputs intact when React resets the form after an action resolves.
  // Successful creation resets only title/minutes explicitly above.
  return <form action={action} onReset={(event) => event.preventDefault()} className="pilot-form">
    {plan && <input type="hidden" name="id" value={plan.id} />}
    <label>숙제·공부 내용<input name="title" required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="예: 쎈 B단계 45~52쪽" /></label>
    <div className="pilot-fields"><label>과목·학원<input name="subject" required maxLength={SUBJECT_MAX} list={listId} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="예: 수학, ○○영어학원" /></label><datalist id={listId}>{[...new Set([...subjects, ...SUBJECTS])].map((item) => <option key={item} value={item} />)}</datalist>
    <label>공부할 날짜<input name="target_date" type="date" min="2000-01-01" max="2100-12-31" required value={targetDate} onChange={(event) => setDate(event.target.value)} /></label>
    <label>예상 시간 (분, 선택)<input name="minutes" type="number" min={1} max={1440} step={1} inputMode="numeric" value={minutes} onChange={(event) => setMinutes(event.target.value)} placeholder="비워도 돼요" /></label></div>
    <p role="status" className={state.ok ? "pilot-success" : "pilot-message"}>{state.message}</p>
    <button disabled={pending} type="submit">{pending ? "저장 중…" : plan ? "수정 내용 저장" : "계획 추가"}</button>
  </form>;
}

export function PlanControls({ plan }: { plan: SavedPlan }) {
  // 완료 표시/취소는 누르는 즉시 바뀐 모습으로 보여주고, 실패하면 원래대로 돌아간다(낙관적 표시).
  const [completed, setCompleted] = useOptimistic(plan.completed);
  const [state, action, pending] = useActionState(async (previous: { message: string; ok?: boolean }, form: FormData) => {
    const operation = form.get("operation");
    if (operation === "complete" || operation === "undo") setCompleted(operation === "complete");
    try { return await changePlan(previous, form); }
    catch { return { ok: false, message: "변경 결과를 확인하지 못했습니다. 연결을 확인한 뒤 목록과 완료 상태를 확인하고 다시 시도해주세요." }; }
  }, { message: "" });
  const [confirming, setConfirming] = useState(false);
  return <form action={action} className="pilot-controls">
    <input type="hidden" name="id" value={plan.id} />
    <button type="submit" name="operation" value={plan.completed ? "undo" : "complete"} disabled={pending} className={pending ? "is-pending" : undefined} aria-label={`${plan.title} ${completed ? "완료 취소" : "완료 표시"}`}>{completed ? "✓ 완료 취소" : "완료 표시"}</button>
    <button type="button" className="secondary" disabled={pending} onClick={() => setConfirming(!confirming)}>{confirming ? "삭제 취소" : "삭제"}</button>
    {confirming && <div className="pilot-delete"><p>이 계획을 목록에서 삭제할까요? 기록은 보관되며 완전 삭제는 아닙니다.</p><input type="hidden" name="confirmed" value="yes" /><button type="submit" name="operation" value="archive" disabled={pending}>목록에서 삭제 확인</button></div>}
    <p role="status" className={state.ok ? "pilot-success" : "pilot-message"}>{state.message}</p>
  </form>;
}

export function LogoutButton() {
  const [state, action, pending] = useActionState(logout, { message: "" });
  return <form action={action} className="pilot-controls"><button disabled={pending} type="submit" className="secondary">{pending ? "처리 중…" : "로그아웃"}</button><p role="status">{state.message}</p></form>;
}
