import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, touchStudentSeen } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { SetupNotice } from "./auth-page";
import { LogoutButton } from "./plan-forms";
import { SupportForm, SupportStatusForm } from "./support-forms";
import { supportPagination, SUPPORT_PAGE_SIZE } from "@/lib/support-pagination";
import { StudyNav } from "./study-nav";

type Ticket = { id: string; category: string; title: string; body: string; status: string; created_at: string };
type Reply = { id: string; ticket_id: string; body: string; created_at: string };
export async function SupportPage({ admin = false, page: rawPage }: { admin?: boolean; page?: string | string[] }) {
  if (!supabaseConfig()) return <main className="pilot-shell"><SetupNotice /></main>;
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: access, error: accessError } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
  if (!accessError && access?.account_status === "active" && !admin && access.role === "admin") redirect("/admin/support");
  if (accessError || access?.role !== (admin ? "admin" : "student") || access.account_status !== "active") return <main className="pilot-shell"><section className="pilot-card"><h1>문의함을 이용할 수 없습니다</h1><p>계정 상태를 확인할 수 없거나 접근 권한이 없습니다. 담당 선생님에게 기존 연락 방법으로 문의해주세요.</p><LogoutButton /><Link href="/login">로그인 화면</Link></section></main>;
  if (!admin) await touchStudentSeen(db);
  const pagination = supportPagination(rawPage);
  const path = admin ? "/admin/support" : "/support";
  let query = db.from("support_tickets").select("id,category,title,body,status,created_at").order("created_at", { ascending: false }).order("id", { ascending: false });
  if (!admin) query = query.eq("student_id", user.id);
  const { data, error } = await query.range(pagination.from, pagination.to);
  const hasNext = (data?.length ?? 0) > SUPPORT_PAGE_SIZE;
  const tickets = (data ?? []).slice(0, SUPPORT_PAGE_SIZE) as Ticket[];
  const replyResult = !error && tickets.length ? await db.from("support_replies").select("id,ticket_id,body,created_at").in("ticket_id", tickets.map((ticket) => ticket.id)).order("created_at") : { data: [], error: null };
  const replies = (replyResult.data ?? []) as Reply[];
  return <main className="pilot-shell pilot-wide">
    <header className="pilot-heading"><Link className="brand" href="/">✳ 공부정원</Link><LogoutButton /></header>
    {!admin && <StudyNav active="support" />}
    <nav className="pilot-links" aria-label="문의 메뉴">{!admin && <Link href="/plans">내 공부 계획</Link>}<Link href="/help">로그인 도움 안내</Link><Link href="/guide">시험 운영·계정 삭제 안내</Link></nav>
    <section className="pilot-card"><h1>{admin ? "문의 관리" : "내 비공개 문의"}</h1><p>{admin ? "학생 문의에 답변하고 처리 상태를 관리합니다. 학습 계획 열람 권한과는 별개입니다." : "내 문의와 관리자 답변은 다른 학생에게 보이지 않습니다."}</p><p>계정 삭제 요청은 본인 확인과 별도 처리를 거칩니다. 문의의 완료 표시는 계정 삭제 완료를 뜻하지 않습니다.</p>
      {error ? <p role="alert" className="pilot-message">문의함을 불러오지 못했습니다. 연결 상태를 확인해주세요. 서비스를 준비 중일 수도 있습니다. 급한 문의는 담당 선생님에게 기존 연락 방법으로 전달해주세요.</p> : <>
        {!admin && <details><summary>새 문의 작성</summary><p>하루 5개, 미처리 문의 10개까지 접수할 수 있습니다.</p><SupportForm /></details>}
        <p>{pagination.page}페이지 · 최신순으로 한 페이지에 최대 50개를 표시합니다.</p>
        <nav className="pilot-links" aria-label="문의 목록 페이지">
          {pagination.page > 1 && <><Link href={path}>처음으로</Link><Link href={`${path}?page=${pagination.page - 1}`}>이전 페이지 (더 최근 문의)</Link></>}
          {hasNext && <Link href={`${path}?page=${pagination.page + 1}`}>다음 페이지 (이전 문의)</Link>}
        </nav>
        {tickets.length === 0 && <p>{pagination.page === 1 ? "아직 문의가 없습니다." : "이 페이지에는 문의가 없습니다. 처음으로 돌아가 확인해주세요."}</p>}
        {replyResult.error && <p role="alert">답변을 불러오지 못했습니다. 새로고침해주세요.</p>}
        <ul className="pilot-plans">{tickets.map((ticket) => <li key={ticket.id}><h2>{ticket.title}</h2><p>{ticket.category} · {ticket.status} · {new Date(ticket.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}</p><p className="support-body">{ticket.body}</p>
          <h3>관리자 답변</h3>{!replyResult.error && replies.filter((reply) => reply.ticket_id === ticket.id).length === 0 && <p>아직 답변이 없습니다.</p>}
          {replies.filter((reply) => reply.ticket_id === ticket.id).map((reply) => <p key={reply.id} className="support-body">{reply.body}</p>)}
          {admin && <><details><summary>답변 작성</summary><SupportForm ticketId={ticket.id} /></details><details><summary>처리 상태 변경</summary><SupportStatusForm ticketId={ticket.id} status={ticket.status} /></details></>}
        </li>)}</ul>
      </>}
    </section>
  </main>;
}
