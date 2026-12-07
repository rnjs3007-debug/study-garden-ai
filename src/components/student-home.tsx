// 메인 페이지: 로그인한 학생에게는 체험용 대신 오늘 할 일과 처음 시작하기 카드를 보여준다.
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { todaySeoul } from "@/lib/pilot-validation";
import { loadStartSteps, loadTeacherTasks, type DayTask } from "@/lib/student-day";
import { GardenToday } from "@/components/garden-today";
import { StartChecklist } from "@/components/start-checklist";
import { HelpButton } from "@/components/help-button";

export async function loadStudentHome() {
  if (!supabaseConfig()) return null;
  try {
    const db = await createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return null;
    const { data: access } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
    if (access?.role !== "student" || access.account_status !== "active") return null;
    const today = todaySeoul();
    const [plans, teacher, steps] = await Promise.all([
      db.from("study_plans").select("id,title,subject,completed").eq("student_id", user.id).eq("target_date", today).is("archived_at", null).order("created_at"),
      loadTeacherTasks(db, today, today),
      loadStartSteps(db, user.id),
    ]);
    const tasks: DayTask[] = [...(plans.data ?? []).map(row => ({ kind: "plan" as const, id: row.id, title: row.title, label: row.subject, date: today, completed: row.completed })), ...teacher.tasks];
    return { tasks, failed: Boolean(plans.error) || teacher.failed, steps };
  } catch { return null; }
}

export function StudentHome({ data }: { data: NonNullable<Awaited<ReturnType<typeof loadStudentHome>>> }) {
  return <div className="student-home">
    <StartChecklist steps={data.steps} />
    <GardenToday tasks={data.tasks} failed={data.failed} footer={<div className="student-home-actions"><Link className="primary-link" href="/garden">정원에서 공부하기 <span aria-hidden="true">↗</span></Link><Link className="secondary-link" href="/plans">내 알림장 열기</Link><Link className="secondary-link" href="/rest">🌿 쉼터</Link></div>} />
    <HelpButton />
  </div>;
}
