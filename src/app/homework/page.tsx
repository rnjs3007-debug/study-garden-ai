import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, touchStudentSeen } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { todaySeoul, validDate } from "@/lib/pilot-validation";
import { homeworkPagination, type Homework, type HomeworkLink } from "@/lib/homework-validation";
import { SetupNotice } from "@/components/auth-page";
import { LogoutButton } from "@/components/plan-forms";
import { StudyNav } from "@/components/study-nav";
import { ConnectionControls } from "@/components/homework-forms";
import { HomeworkList } from "@/components/homework-list";

export const dynamic = "force-dynamic";
export default async function HomeworkPage({ searchParams }: { searchParams: Promise<{ date?: string; all?: string; page?: string; links?: string }> }) {
  if (!supabaseConfig()) return <main className="pilot-shell"><SetupNotice /></main>;
  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: access } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
  if (access?.role === "teacher" && access.account_status === "active") redirect("/teacher");
  if (access?.role !== "student" || access.account_status !== "active") return <main className="pilot-shell"><section className="pilot-card"><h1>학생 알림장을 이용할 수 없습니다</h1><p>현재 계정의 역할이나 이용 상태를 확인해주세요.</p><Link href="/plans">내 화면으로</Link><LogoutButton /></section></main>;
  await touchStudentSeen(db);
  const params = await searchParams;
  const paging = homeworkPagination(params.page);
  const linkPaging = homeworkPagination(params.links);
  const date = params.date && validDate(params.date) ? params.date : todaySeoul();
  const { data: linkData, error: linkError } = await db.from("homework_links").select("id,teacher_label,student_label,status").eq("student_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(linkPaging.from, linkPaging.to);
  let query = db.from("homework_assignments").select("id,link_id,title,detail,due_date,acknowledged_at,completed_at,progress_version,reviewed_version,reviewed_at,feedback,archived_at,homework_links(id,teacher_label,student_label,status)").order("due_date", { ascending: false }).order("id", { ascending: false }).range(paging.from, paging.to);
  if (params.all !== "1") query = query.eq("due_date", date);
  const { data, error: homeworkError } = await query;
  const hasMoreLinks = (linkData?.length ?? 0) > 30;
  const links = (linkData ?? []).slice(0, 30) as HomeworkLink[];
  const hasMore = (data?.length ?? 0) > 30;
  const items = (data ?? []).slice(0, 30) as unknown as Homework[];
  const itemLinks = (data ?? []).flatMap(row => row.homework_links ? (Array.isArray(row.homework_links) ? row.homework_links : [row.homework_links]) : []) as HomeworkLink[];
  const navigation = (page: number, linkPage = linkPaging.page) => `/homework?date=${date}&page=${page}&links=${linkPage}&all=${params.all === "1" ? "1" : "0"}`;
  return <main className="pilot-shell pilot-wide"><header className="pilot-heading"><Link className="brand" href="/">✳ 공부정원</Link><LogoutButton /></header><StudyNav active="homework" />
    <section className="pilot-card"><span className="eyebrow">A NOTE FOR TODAY</span><h1>선생님 숙제</h1><p>선생님의 안내를 읽고, 공부를 마치면 완료를 남겨요. 선생님 확인은 별도로 표시됩니다.</p><form action="/homework" className="pilot-date"><label>마감 날짜<input name="date" type="date" defaultValue={date} required min="2000-01-01" max="2100-12-31" /></label><button>날짜별 보기</button><Link href="/homework?all=1">전체 보기</Link></form>{linkError || homeworkError ? <p role="alert">알림장을 불러오지 못했습니다. 연결 상태를 확인해주세요. 기능 준비가 끝나지 않았을 수도 있습니다.</p> : <>{items.length === 0 && <div className="pilot-empty"><p>표시할 숙제가 없어요. 선생님과 연결하면 이곳에 안내가 도착합니다.</p></div>}<HomeworkList items={items} links={itemLinks} /><p className="muted">한 페이지에 최대 30개를 표시합니다. 날짜별 보기로 이전 숙제를 확인하세요. 새 안내는 페이지를 다시 열거나 새로고침하면 반영됩니다.</p><nav className="pilot-links" aria-label="숙제 페이지">{paging.page > 1 && <Link href={navigation(paging.page - 1)}>이전 숙제</Link>}<span>{paging.page}페이지</span>{hasMore && <Link href={navigation(paging.page + 1)}>다음 숙제</Link>}</nav></>}</section>
    <section className="pilot-card"><h2>내 선생님</h2><p>선생님이 등록한 이메일로 가입·인증하면 자동으로 연결됩니다. 선생님은 오늘 접속 여부와, 연결한 날 이후 날짜별 정원 공부 시간 합계, 선생님이 낸 숙제의 완료 여부를 볼 수 있어요. 내 알림장의 계획·숙제 내용과 완료율은 공유되지 않습니다.</p>{links.length === 0 && <p className="muted">아직 연결된 선생님이 없습니다.</p>}{links.map(link => <details key={link.id}><summary>{link.teacher_label} · {link.status === "pending" ? "선생님 등록 확인 중" : link.status === "active" ? "연결됨" : "연결 종료"}</summary><ConnectionControls link={link} role="student" /></details>)}<nav className="pilot-links" aria-label="연결 페이지">{linkPaging.page > 1 && <Link href={navigation(paging.page, linkPaging.page - 1)}>이전 연결</Link>}<span>연결 {linkPaging.page}페이지</span>{hasMoreLinks && <Link href={navigation(paging.page, linkPaging.page + 1)}>다음 연결</Link>}</nav></section>
  </main>;
}
