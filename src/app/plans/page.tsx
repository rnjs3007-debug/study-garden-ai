import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, touchStudentSeen } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { SUBJECTS, todaySeoul, validDate } from "@/lib/pilot-validation";
import { SetupNotice } from "@/components/auth-page";
import { LogoutButton, PlanControls, PlanForm, SpentForm, type SavedPlan } from "@/components/plan-forms";
import { summarizeStudy, type StudyItem } from "@/lib/study-summary";
import { asStudyItem, loadTeacherTasks } from "@/lib/student-day";
import { TaskCheck } from "@/components/task-check";
import { StudyNav } from "@/components/study-nav";
import { addDays, dayLabel, weekOf, weekTitle } from "@/lib/week";

export const dynamic = "force-dynamic";

function Rate({ label, items }: { label: string; items: StudyItem[] }) {
  const summary = summarizeStudy(items);
  return <div className="notebook-rate">
    <p><strong>{label}</strong> <span role="status">{summary.total}개 중 {summary.completed}개 완료 · {summary.percent}%</span></p>
    <progress aria-label={`${label} 완료율`} max={100} value={summary.percent} />
  </div>;
}

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  if (!supabaseConfig()) return <main className="pilot-shell"><SetupNotice /></main>;
  const db = await createClient();
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: access, error: accessError } = await db.from("account_access").select("role,account_status").eq("user_id", user.id).single();
  if (!accessError && access?.role === "admin" && access.account_status === "active") redirect("/admin/support");
  if (!accessError && access?.role === "teacher" && access.account_status === "active") redirect("/teacher");
  if (accessError || access?.role !== "student" || access.account_status !== "active") return <main className="pilot-shell"><section className="pilot-card"><h1>알림장을 이용할 수 없습니다</h1><p>계정 상태를 확인할 수 없거나 이용이 제한되어 있습니다. 운영자에게 문의해주세요.</p><LogoutButton /></section></main>;
  await touchStudentSeen(db);
  const today = todaySeoul();
  const requested = (await searchParams).date;
  const date = requested && validDate(requested) ? requested : today;
  const days = weekOf(date);
  const columns = "id,title,subject,target_date,minutes,completed,spent_minutes";
  const { data, error } = await db.from("study_plans").select(columns).eq("student_id", user.id).gte("target_date", days[0]).lte("target_date", days[6]).is("archived_at", null).order("created_at");
  const plans = (data ?? []) as SavedPlan[];
  // 오늘이 보고 있는 주에 없으면 오늘 완료율만 따로 가져온다.
  const todayRows = days.includes(today) ? { data: plans.filter(plan => plan.target_date === today), error: null } : await db.from("study_plans").select(columns).eq("student_id", user.id).eq("target_date", today).is("archived_at", null);
  // 선생님 숙제(마감일 기준)도 요일 칸과 완료율에 함께 넣는다.
  const teacher = await loadTeacherTasks(db, days[0], days[6]);
  const teacherToday = days.includes(today) ? { tasks: teacher.tasks.filter(task => task.date === today), failed: teacher.failed } : await loadTeacherTasks(db, today, today);
  const recent = await db.from("study_plans").select("subject").eq("student_id", user.id).order("created_at", { ascending: false }).limit(100);
  const subjects = [...new Set((recent.data ?? []).map(row => String(row.subject)))].filter(item => !(SUBJECTS as readonly string[]).includes(item)).slice(0, 8);
  const focus = plans.length ? await db.rpc("plan_focus_totals", { p_ids: plans.map(plan => plan.id) }) : { data: [], error: null };
  const actualSeconds = new Map<string, number>();
  for (const session of focus.data ?? []) actualSeconds.set(session.plan_id, Number(session.elapsed_seconds));
  const thisWeek = days.includes(today);
  return <main className="pilot-shell pilot-wide">
    <header className="pilot-heading"><Link className="brand" href="/">✳ 공부정원</Link><LogoutButton /></header>
    <StudyNav active="plans" />
    <section className="pilot-card notebook"><h1>나의 알림장</h1><p>학교·학원·과외 숙제와 공부 계획을 날짜별로 적어요. 정원에서 골라 타이머로 시간을 잴 수 있어요. 이 알림장은 나만 볼 수 있어요.</p>
      {error ? <p role="alert" className="pilot-message">알림장을 불러오지 못했습니다. 연결 상태를 확인하고 새로고침해주세요.</p> : <>
        <div className="notebook-rates">
          {todayRows.error ? <p className="pilot-message">오늘 완료율을 불러오지 못했어요.</p> : <Rate label="오늘" items={[...((todayRows.data ?? []) as SavedPlan[]), ...teacherToday.tasks.map(asStudyItem)]} />}
          <Rate label={thisWeek ? "이번 주" : "이 주"} items={[...plans, ...teacher.tasks.map(asStudyItem)]} />
        </div>
        <nav className="notebook-week-nav" aria-label="주 이동">
          <Link href={`/plans?date=${addDays(days[0], -7)}`}>‹ 지난주</Link>
          <strong>{weekTitle(days)}</strong>
          <Link href={`/plans?date=${addDays(days[0], 7)}`}>다음 주 ›</Link>
          {!thisWeek && <Link href="/plans">이번 주로</Link>}
        </nav>
        <form action="/plans" className="pilot-date"><label>조회 날짜<input aria-label="조회 날짜" name="date" type="date" defaultValue={date} min="2000-01-01" max="2100-12-31" required /></label><button type="submit">보기</button></form>
        {teacher.failed && <p role="status" className="pilot-message">선생님 숙제를 불러오지 못했어요. 내 숙제는 계속 이용할 수 있어요.</p>}
        {focus.error && <p role="status" className="pilot-message">실제 집중 기록을 불러오지 못했습니다. 알림장은 계속 이용할 수 있어요.</p>}
        <ol className="notebook-week">{days.map(day => {
          const label = dayLabel(day);
          const items = plans.filter(plan => plan.target_date === day);
          const fromTeacher = teacher.tasks.filter(task => task.date === day);
          return <li key={day} className={`notebook-day${day === today ? " is-today" : ""}${day === date ? " is-selected" : ""}`} aria-label={`${label.month}월 ${label.day}일 ${label.weekday}요일`}>
            <h2><span>{label.weekday}</span> {label.day}{day === today && <em>오늘</em>}</h2>
            {items.length === 0 && fromTeacher.length === 0 ? <p className="notebook-empty">비어 있어요</p> : <ul>{fromTeacher.map(task => <li key={`t-${task.id}`} className={`notebook-teacher${task.completed ? " is-done" : ""}`}>
              <span className="tag teacher-tag">📌선생님</span>
              <h3 className={task.completed ? "pilot-done" : ""}>{task.title}</h3>
              <p className="muted">{task.label} · {task.readonly ? "보기만 가능" : task.completed ? "완료" : "이날 마감"}</p>
              <div className="notebook-teacher-row"><TaskCheck task={task} /><span className="muted">{task.completed ? "완료했어요" : "끝내면 체크"}</span><Link href={`/homework?date=${task.date}`}>자세히</Link></div>
            </li>)}{items.map(plan => <li key={plan.id} className={plan.completed ? "is-done" : ""}>
              <span className="tag">{plan.subject}</span>
              <h3 className={plan.completed ? "pilot-done" : ""}>{plan.title}</h3>
              <p className="muted notebook-times">{plan.minutes ? <span>예상 {plan.minutes}분</span> : null}<span>실제 {focus.error ? "확인 불가" : `${Math.floor((actualSeconds.get(plan.id) ?? 0) / 60) + (plan.spent_minutes ?? 0)}분`}</span></p>
              <SpentForm plan={plan} />
              <PlanControls plan={plan} />
              <details><summary>수정</summary><PlanForm date={day} plan={plan} subjects={subjects} /></details>
            </li>)}</ul>}
            <Link className="notebook-add" href={`/plans?date=${day}#new-plan`} aria-label={`${label.month}월 ${label.day}일에 적기`}>+ 적기</Link>
          </li>;
        })}</ol>
        <p className="muted notebook-note">⏱ 공부 시간은 정원 타이머 시간과 직접 적은 시간을 더한 거예요. 선생님은 타이머 시간만 볼 수 있어요. <Link href="/garden">정원에서 공부하기 →</Link></p>
      </>}
    </section>
    <section id="new-plan" className="pilot-card"><h2>알림장에 적기</h2><PlanForm key={date} date={date} subjects={subjects} /></section>
  </main>;
}
