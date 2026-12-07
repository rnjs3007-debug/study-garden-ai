"use client";
import { useActionState, type ReactNode } from "react";
import { registerStudent, cancelStudentRegistration, changeConnection, assignHomework, updateHomework, reviewHomework, archiveHomework, type HomeworkState } from "@/app/homework/actions";
import type { HomeworkLink, Homework } from "@/lib/homework-validation";

function ActionForm({ action, children, label }: { action: (state: HomeworkState, form: FormData) => Promise<HomeworkState>; children: ReactNode; label: string }) {
  const [state, submit, pending] = useActionState(async (previous: HomeworkState, form: FormData) => {
    try { return await action(previous, form); } catch { return { message: "처리 결과를 확인하지 못했습니다. 중복 등록을 피하도록 새로고침 후 목록을 확인해주세요." }; }
  }, { message: "" });
  return <form action={submit} className="pilot-form" onReset={event => event.preventDefault()}><fieldset disabled={pending} style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: "1rem", minWidth: 0 }}>{children}<button type="submit">{pending ? "저장 중…" : label}</button></fieldset><p role="status" className={state.ok ? "pilot-success" : "pilot-message"}>{state.message}</p></form>;
}
export function StudentRegistrationForm() {
  return <ActionForm action={registerStudent} label="학생 등록"><p>학생이 사용할 이메일을 등록해주세요. 이미 가입·인증한 학생은 바로 연결되고, 아직 가입하지 않은 학생은 같은 이메일로 가입·인증하면 자동 연결됩니다.</p><label>학생 이메일<input name="email" type="email" required maxLength={254} autoComplete="off" placeholder="student@example.com" /></label><label>학생 이름<input name="student_label" required maxLength={40} /></label><label>선생님 이름<input name="teacher_label" required maxLength={40} placeholder="예: 수학 선생님" /></label><p className="muted">등록 후 학생에게 공부정원 주소와 등록한 이메일을 안내해주세요. 초대 메일은 자동 발송하지 않습니다. 가입 대기는 30일 동안 유지됩니다.</p></ActionForm>;
}
export function CancelStudentRegistrationForm({ id }: { id: string }) {
  return <ActionForm action={cancelStudentRegistration} label="가입 대기 취소"><input type="hidden" name="id" value={id} /></ActionForm>;
}
export function ConnectionControls({ link, role }: { link: HomeworkLink; role: "student" | "teacher" }) {
  if (!["pending", "active"].includes(link.status)) return <p className="muted">선생님과 연결이 끝났어요. 이전 숙제는 볼 수만 있어요.</p>;
  return <ActionForm action={changeConnection} label="연결 해제"><input type="hidden" name="id" value={link.id} /><input type="hidden" name="role" value={role} /><input type="hidden" name="action" value="revoke" /><p className="muted">연결을 해제하면 선생님은 이 연결의 숙제에 접근할 수 없습니다. 학생 기록은 보존됩니다.</p></ActionForm>;
}
export function HomeworkAssignForm({ links, date }: { links: HomeworkLink[]; date: string }) {
  return <ActionForm action={assignHomework} label="숙제 등록"><label>학생<select name="link_id" required>{links.map(link => <option key={link.id} value={link.id}>{link.student_label}</option>)}</select></label><label>숙제 제목<input name="title" required maxLength={120} placeholder="수학 · 일차방정식 복습" /></label><label>상세 안내<textarea name="detail" maxLength={2000} rows={4} placeholder="교재와 문제 번호, 준비할 내용을 적어주세요." /></label><label>마감 날짜<input type="date" name="due_date" required defaultValue={date} min="2000-01-01" max="2100-12-31" /></label><p className="muted">학생 알림장에 저장됩니다. 휴대폰 푸시나 이메일 발송은 하지 않습니다.</p></ActionForm>;
}
export function HomeworkProgressForm({ item }: { item: Homework }) {
  return <ActionForm action={updateHomework} label="내 숙제 상태 저장"><input type="hidden" name="id" value={item.id} /><label>공부 상태<select name="action" defaultValue={item.completed_at ? "undo" : "read"}>{!item.acknowledged_at && <option value="read">안내 읽음</option>}{item.acknowledged_at && !item.completed_at && <option value="read">공부 중</option>}{item.completed_at ? <option value="undo">완료 취소 · 다시 공부하기</option> : <option value="complete">숙제 완료</option>}</select></label><p className="muted">완료를 취소하면 이전 선생님 확인도 해제됩니다.</p></ActionForm>;
}
export function HomeworkReviewForm({ item }: { item: Homework }) {
  return <><ActionForm action={reviewHomework} label="선생님 확인 저장"><input type="hidden" name="id" value={item.id} /><input type="hidden" name="version" value={item.progress_version} /><label>피드백<textarea name="feedback" defaultValue={item.feedback} maxLength={2000} rows={3} /></label></ActionForm></>;
}
export function HomeworkArchiveForm({ id }: { id: string }) { return <ActionForm action={archiveHomework} label="이 숙제 보관"><input type="hidden" name="id" value={id} /><p className="muted">보관하면 학생은 더 이상 완료 상태를 바꾸지 못합니다. 원본과 기록은 남습니다.</p></ActionForm>; }
