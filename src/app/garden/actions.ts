"use server";
import { studentContext } from "@/lib/supabase/server";
import type { GardenCommand, GardenState } from "@/lib/garden";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function gardenCommand(command: GardenCommand, session: string | null = null, plan: string | null = null, visible: boolean | null = null): Promise<{ data?: GardenState; error?: string }> {
  if (!["status", "start", "pause", "resume", "end", "presence"].includes(command) || (session !== null && !uuid.test(session)) || (plan !== null && !uuid.test(plan)) || (visible !== null && typeof visible !== "boolean")) return { error: "입력 내용을 확인해주세요." };
  try {
    const { db } = await studentContext();
    const { data, error } = await db.rpc("garden_command", { p_command: command, p_session: session, p_plan: plan, p_visible: visible });
    if (error || !data) return { error: "정원 기록을 처리하지 못했습니다. 상태 새로고침으로 저장 결과를 확인해주세요." };
    return { data: data as GardenState };
  } catch { return { error: "정원에 연결하지 못했습니다. 로그인과 연결 상태를 확인해주세요." }; }
}
