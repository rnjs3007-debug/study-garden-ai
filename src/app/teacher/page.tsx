import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { todaySeoul, validDate } from "@/lib/pilot-validation";
import { homeworkPagination, type Homework, type HomeworkLink } from "@/lib/homework-validation";
import { SetupNotice } from "@/components/auth-page";
import { LogoutButton } from "@/components/plan-forms";
import { StudentRegistrationForm, CancelStudentRegistrationForm, ConnectionControls, HomeworkAssignForm } from "@/components/homework-forms";
import { HomeworkList } from "@/components/homework-list";
import { TeacherToday, type TodayRow } from "@/components/teacher-today";
import { TeacherDay, type DayRow } from "@/components/teacher-day";
export const dynamic = "force-dynamic";
export default async function TeacherPage({ searchParams }: { searchParams: Promise<{ date?: string; page?: string; links?: string }> }) {
  if (!supabaseConfig()) return <main className="pilot-shell"><SetupNotice /></main>;
  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: access } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
  if (access?.role !== "teacher" || access.account_status !== "active") return <main className="pilot-shell"><section className="pilot-card"><h1>선생님 승인이 필요합니다</h1><p>운영자가 승인한 선생님 계정만 이용할 수 있습니다. 관리자 계정의 문의 권한과 숙제 지도 권한은 서로 다릅니다.</p><Link href="/plans">내 화면으로</Link><LogoutButton /></section></main>;
  const params = await searchParams;
  const { data: todayData, error: todayError } = await db.rpc("teacher_today_overview");
  const paging = homeworkPagination(params.page);
  const linkPaging = homeworkPagination(params.links);
  const today = todaySeoul();
  const date = params.date && validDate(params.date) ? params.date : today;
  // 미래 날짜는 서버 함수가 거부하므로 부르지 않는다.
  const { data: dayData, error: dayError } = date <= today ? await db.rpc("teacher_day_overview", { p_date: date }) : { data: [], error: null };
  const { data: linkData, error: linkError } = await db.from("homework_links").select("id,teacher_label,student_label,status").eq("teacher_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(linkPaging.from, linkPaging.to);
  const { data, error: homeworkError } = await db.from("homework_assignments").select("id,link_id,title,detail,due_date,acknowledged_at,completed_at,progress_version,reviewed_version,reviewed_at,feedback,archived_at,homework_links(id,teacher_label,student_label,status)").eq("due_date", date).order("created_at", { ascending: false }).order("id", { ascending: false }).range(paging.from, paging.to);
  const { data: registrations, error: registrationError } = await db.from("homework_email_registrations").select("id,email,student_label,status,expires_at").eq("teacher_id", user.id).eq("status", "waiting").order("created_at", { ascending: false }).range(linkPaging.from, linkPaging.to);
  const hasMoreRegistrations = (registrations?.length ?? 0) > 30;
  const waiting = (registrations ?? []).slice(0, 30);
  const hasMoreLinks = (linkData?.length ?? 0) > 30;
  const links = (linkData ?? []).slice(0, 30) as HomeworkLink[];
  const active = links.filter(link => link.status === "active");
  const hasMore = (data?.length ?? 0) > 30;
  const items = (data ?? []).slice(0, 30) as unknown as Homework[];
  const itemLinks = (data ?? []).flatMap(row => row.homework_links ? (Array.isArray(row.homework_links) ? row.homework_links : [row.homework_links]) : []) as HomeworkLink[];
  const navigation = (page: number, linkPage = linkPaging.page) => `/teacher?date=${date}&page=${page}&links=${linkPage}`;
  return <main className="pilot-shell pilot-wide"><header className="pilot-heading"><Link className="brand" href="/">✳ 공부정원</Link><LogoutButton /></header><nav className="pilot-links" aria-label="선생님 메뉴"><Link href="/teacher" aria-current="page">숙제 알림장</Link><Link href="/help">이용 도움</Link></nav>
    <TeacherToday rows={(todayData ?? []) as TodayRow[]} failed={Boolean(todayError)} />
    <TeacherDay date={date} today={today} rows={(dayData ?? []) as DayRow[]} failed={Boolean(dayError)} />
    <section className="pilot-card"><span className="eyebrow">GROWING TOGETHER</span><h1>선생님 숙제 알림장</h1><p>등록한 학생의 숙제를 확인합니다. 학생의 개인 알림장 내용은 공유되지 않습니다.</p><form action="/teacher" className="pilot-date"><label>마감 날짜<input name="date" type="date" required defaultValue={date} min="2000-01-01" max="2100-12-31" /></label><button>날짜별 확인</button></form>{linkError || homeworkError ? <p role="alert">숙제 목록을 불러오지 못했습니다. 연결 또는 기능 준비 상태를 확인해주세요.</p> : <><p>이 날짜 숙제 {items.length}개 · 학생 완료 {items.filter(item => item.completed_at).length}개 · 선생님 확인 {items.filter(item => item.reviewed_version === item.progress_version && item.reviewed_at).length}개</p>{items.length === 0 && <p className="pilot-empty">이 날짜에 마감하는 숙제가 없습니다.</p>}<HomeworkList items={items} links={itemLinks} teacher /><p className="muted">한 화면에 최대 30개까지 보여요. 학생이 바꾼 상태는 새로고침하면 보여요(알림은 따로 가지 않아요).</p><nav className="pilot-links" aria-label="숙제 페이지">{paging.page > 1 && <Link href={navigation(paging.page - 1)}>이전 숙제</Link>}<span>{paging.page}페이지</span>{hasMore && <Link href={navigation(paging.page + 1)}>다음 숙제</Link>}</nav></>}</section>
    <section className="pilot-card"><h2>새 숙제 안내</h2>{active.length ? <HomeworkAssignForm links={active} date={date} /> : <p>학생 이메일을 등록해주세요. 학생의 가입·인증이 완료되면 숙제를 등록할 수 있습니다.</p>}</section>
    <section className="pilot-card"><h2>학생 등록</h2><StudentRegistrationForm /><h3>가입 대기</h3>{registrationError ? <p role="alert">가입 대기 목록을 불러오지 못했습니다. 새로고침 후 확인해주세요.</p> : waiting.length === 0 ? <p className="muted">가입 대기 중인 학생이 없습니다.</p> : waiting.map(entry => <details key={entry.id}><summary>{entry.student_label} · {entry.email}</summary><p>가입·이메일 인증 대기 · 등록 후 30일 유효. 기간이 지났다면 학생 이메일을 다시 등록해주세요.</p><CancelStudentRegistrationForm id={entry.id} /></details>)}{hasMoreRegistrations && <Link href={navigation(paging.page, linkPaging.page + 1)}>다음 가입 대기</Link>}<h3>내 학생</h3>{links.map(link => <details key={link.id}><summary>{link.student_label} · {link.status === "active" ? "연결됨" : "이메일 등록 필요"}</summary><ConnectionControls link={link} role="teacher" /></details>)}<nav className="pilot-links" aria-label="연결 페이지">{linkPaging.page > 1 && <Link href={navigation(paging.page, linkPaging.page - 1)}>이전 연결</Link>}<span>연결 {linkPaging.page}페이지</span>{hasMoreLinks && <Link href={navigation(paging.page, linkPaging.page + 1)}>다음 연결</Link>}</nav></section>
  </main>;
}
