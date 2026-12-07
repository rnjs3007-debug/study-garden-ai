import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, touchStudentSeen } from "@/lib/supabase/server";
import { todaySeoul } from "@/lib/pilot-validation";
import { supabaseConfig } from "@/lib/supabase/config";
import { SetupNotice } from "@/components/auth-page";
import { LogoutButton } from "@/components/plan-forms";
import { StudyNav } from "@/components/study-nav";
import { GardenRoom } from "@/components/garden-room";
import type { GardenState } from "@/lib/garden";
import { loadTeacherTasks, type DayTask } from "@/lib/student-day";
import "./garden.css";
export const dynamic = "force-dynamic";
export default async function GardenPage() {
  if (!supabaseConfig()) return <main className="pilot-shell"><SetupNotice /></main>;
  const db = await createClient();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) redirect("/login");
  const { data: access } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
  if (access?.role !== "student" || access.account_status !== "active") return <main className="pilot-shell"><section className="pilot-card"><h1>학생 정원을 이용할 수 없습니다</h1><p>학생 계정과 이용 상태를 확인해주세요.</p><Link href="/plans">내 화면으로</Link><LogoutButton /></section></main>;
  await touchStudentSeen(db);
  const { data: state, error: loadError } = await db.rpc("garden_command", { p_command: "status" });
  const { data: rows, error: planError } = await db.from("study_plans").select("id,title,subject,target_date,minutes").eq("student_id", user.id).is("archived_at", null).eq("completed", false).order("target_date", { ascending: false }).limit(50);
  // 오늘 적은 숙제를 먼저 보여주고, 나머지는 최근 날짜 순으로 둔다.
  const today = todaySeoul();
  const todayRows = await db.from("study_plans").select("id,title,subject,completed").eq("student_id", user.id).eq("target_date", today).is("archived_at", null).order("created_at");
  const teacher = await loadTeacherTasks(db, today, today);
  const todayTasks: DayTask[] = [...(todayRows.data ?? []).map(row => ({ kind: "plan" as const, id: row.id, title: row.title, label: row.subject, date: today, completed: row.completed })), ...teacher.tasks];
  const plans = (rows ?? []).sort((a, b) => Number(b.target_date === today) - Number(a.target_date === today)).map(plan => ({ id: plan.id, title: `[${plan.subject}] ${plan.title}${plan.target_date === today ? " · 오늘" : ` · ${Number(plan.target_date.slice(5, 7))}/${Number(plan.target_date.slice(8))}`}`, minutes: plan.minutes as number | null }));
  return <main className="pilot-shell pilot-wide"><header className="pilot-heading"><Link className="brand" href="/">✳ 공부정원</Link><LogoutButton /></header><StudyNav active="garden" />
    {loadError || !state ? <section className="pilot-card"><h1>정원을 준비하고 있어요</h1><p role="alert">정원 저장소에 연결하지 못했습니다. 잠시 후 새로고침해주세요. 기존 계획은 계속 이용할 수 있습니다.</p><Link href="/plans">내 알림장으로</Link></section> : <><p role={planError ? "alert" : undefined}>{planError ? "계획 목록을 불러오지 못했어요. 새로고침 후 계획을 선택하거나 자유 공부로 시작할 수 있어요." : ""}</p><GardenRoom initial={state as GardenState} plans={plans} today={todayTasks} todayFailed={teacher.failed} /></>}
  </main>;
}
