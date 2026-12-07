// 학생 화면(알림장·정원·메인)에 선생님 숙제를 함께 보여주기 위한 공통 조회.
// 학생 본인에게 온 숙제만 RLS로 읽히며, 선생님에게 새로 공개되는 정보는 없다.
// 선생님이 보관한 숙제는 끝난 기록이라 합친 화면·완료율에서 빼고, 선생님 숙제 페이지에만 남긴다.
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

export type DayTask = {
  kind: "plan" | "teacher";
  id: string;
  title: string;
  /** 내 숙제는 과목·학원, 선생님 숙제는 선생님 이름 */
  label: string;
  date: string;
  completed: boolean;
  /** 보관됐거나 연결이 끝난 선생님 숙제는 체크할 수 없다. */
  readonly?: boolean;
};

type HomeworkRow = { id: string; title: string; due_date: string; completed_at: string | null; archived_at: string | null; homework_links: { teacher_label: string; status: string } | { teacher_label: string; status: string }[] | null };

export async function loadTeacherTasks(db: Db, from: string, to: string): Promise<{ tasks: DayTask[]; failed: boolean }> {
  try {
    const { data, error } = await db.from("homework_assignments").select("id,title,due_date,completed_at,archived_at,homework_links(teacher_label,status)").gte("due_date", from).lte("due_date", to).is("archived_at", null).order("due_date").order("id").limit(200);
    if (error) return { tasks: [], failed: true };
    return { failed: false, tasks: ((data ?? []) as unknown as HomeworkRow[]).map(row => {
      const link = Array.isArray(row.homework_links) ? row.homework_links[0] : row.homework_links;
      return { kind: "teacher", id: row.id, title: row.title, label: link?.teacher_label || "선생님", date: row.due_date, completed: Boolean(row.completed_at), readonly: Boolean(row.archived_at) || link?.status !== "active" };
    }) };
  } catch { return { tasks: [], failed: true }; }
}

/** 완료율 계산용: 선생님 숙제도 한 항목으로 센다(id 충돌 방지 접두어). */
export function asStudyItem(task: DayTask) {
  return { id: `${task.kind}:${task.id}`, subject: task.label, title: task.title, minutes: null, completed: task.completed };
}

/** 첫 방문 체크리스트: 본인 기록만으로 판단한다(DB 변경 없음). */
export async function loadStartSteps(db: Db, userId: string) {
  const [plan, focus, planDone, homeworkDone] = await Promise.all([
    db.from("study_plans").select("id").eq("student_id", userId).limit(1),
    db.from("focus_sessions").select("id").eq("student_id", userId).limit(1),
    db.from("study_plans").select("id").eq("student_id", userId).eq("completed", true).limit(1),
    db.from("homework_assignments").select("id").not("completed_at", "is", null).limit(1),
  ]);
  return {
    wrote: (plan.data?.length ?? 0) > 0,
    timer: (focus.data?.length ?? 0) > 0,
    checked: (planDone.data?.length ?? 0) > 0 || (homeworkDone.data?.length ?? 0) > 0,
    failed: Boolean(plan.error || focus.error || planDone.error),
  };
}
