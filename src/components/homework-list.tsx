import { homeworkStatus, type Homework, type HomeworkLink } from "@/lib/homework-validation";
import { HomeworkProgressForm, HomeworkReviewForm, HomeworkArchiveForm } from "./homework-forms";
export function HomeworkList({ items, links, teacher = false }: { items: Homework[]; links: HomeworkLink[]; teacher?: boolean }) {
  return <ul className="pilot-plans">{items.map(item => {
    const link = links.find(link => link.id === item.link_id);
    const readOnly = Boolean(item.archived_at) || link?.status !== "active";
    return <li key={item.id}><div className="section-heading"><h2>{item.title}</h2><span className="tag">{homeworkStatus(item)}</span></div><p className="muted">{teacher ? link?.student_label : link?.teacher_label} · 마감 {item.due_date}{readOnly ? " · 보관됨(보기만 가능)" : ""}</p><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.detail}</p><p>안내 확인: {item.acknowledged_at ? "읽음" : "아직 읽지 않음"} · 수행: {item.completed_at ? "완료" : "미완료"}</p>{item.reviewed_at && <aside className="pilot-empty"><strong>{item.reviewed_version === item.progress_version ? "선생님 피드백" : "이전 완료 상태에 대한 피드백 · 재확인 필요"}</strong><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.feedback || "선생님이 숙제를 확인했어요."}</p></aside>}{!readOnly && (teacher ? <>{item.completed_at && <details><summary>숙제 확인·피드백</summary><HomeworkReviewForm item={item} /></details>}<details><summary>숙제 보관</summary><HomeworkArchiveForm id={item.id} /></details></> : <HomeworkProgressForm item={item} />)}</li>;
  })}</ul>;
}
