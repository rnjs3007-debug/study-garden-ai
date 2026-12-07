"use client";
import { useActionState, useState } from "react";
import { createTicket, replyTicket, updateTicketStatus } from "@/app/support/actions";
import { SUPPORT_CATEGORIES, SUPPORT_STATUSES } from "@/lib/support-validation";
import type { FormState } from "@/lib/pilot-validation";

export function SupportForm({ ticketId }: { ticketId?: string }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<string>("이용 오류");
  const [state, action, pending] = useActionState(async (previous: FormState, form: FormData) => {
    try {
      const result = await (ticketId ? replyTicket : createTicket)(previous, form);
      if (result.ok) { setTitle(""); setBody(""); }
      return result;
    } catch { return { message: "처리 결과를 확인하지 못했습니다. 입력은 이 화면에 남아 있습니다. 중복 접수를 피하도록 목록을 확인한 후 다시 시도해주세요." }; }
  }, { message: "" });
  return <form action={action} onReset={(event) => event.preventDefault()} className="pilot-form">
    {ticketId ? <input type="hidden" name="ticket_id" value={ticketId} /> : <>
      <label>문의 분류<select name="category" value={category} onChange={(event) => setCategory(event.target.value)}>{SUPPORT_CATEGORIES.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>제목<input name="title" required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    </>}
    <label>{ticketId ? "관리자 답변" : "문의 내용"}<textarea name="body" required maxLength={2000} rows={5} value={body} onChange={(event) => setBody(event.target.value)} /></label>
    <p className="muted">비밀번호, 인증 링크, 다른 사람의 개인정보는 적지 마세요.</p>
    <p role="status" className={state.ok ? "pilot-success" : "pilot-message"}>{state.message}</p>
    <button disabled={pending}>{pending ? "처리 중…" : ticketId ? "답변 등록" : "문의 접수"}</button>
  </form>;
}
export function SupportStatusForm({ ticketId, status }: { ticketId: string; status: string }) {
  const [value, setValue] = useState(status);
  const [state, action, pending] = useActionState(async (previous: FormState, form: FormData) => {
    try { return await updateTicketStatus(previous, form); }
    catch { return { message: "결과를 확인하지 못했습니다. 새로고침하여 상태를 확인해주세요." }; }
  }, { message: "" });
  return <form action={action} onReset={(event) => event.preventDefault()} className="pilot-form">
    <input type="hidden" name="ticket_id" value={ticketId} />
    <label>처리 상태<select name="status" value={value} onChange={(event) => setValue(event.target.value)}>{SUPPORT_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label>
    <button disabled={pending}>{pending ? "처리 중…" : "상태 저장"}</button><p role="status">{state.message}</p>
  </form>;
}
