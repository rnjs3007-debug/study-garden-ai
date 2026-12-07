// 정원 화면이 닫힐 때 브라우저가 보내는 '일시정지' 요청(sendBeacon).
// 같은 사이트에서 온 요청만, 로그인한 활성 학생 본인의 진행 세션만 멈춘다(garden_command가 다시 검사).
import { studentContext } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  // 브라우저가 붙이는 Sec-Fetch-Site가 있으면 그것으로, 없으면 Origin과 Host를 비교한다(다른 사이트·Origin 없는 요청은 거절).
  const fetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let sameSite = false;
  if (fetchSite !== null) sameSite = fetchSite === "same-origin";
  else { try { sameSite = origin !== null && host !== null && new URL(origin).host === host; } catch { sameSite = false; } }
  if (!sameSite) return new Response(null, { status: 403 });
  let session: unknown;
  // sendBeacon은 text/plain으로 보내므로 본문을 글자로 읽어 JSON으로 해석한다.
  try { session = (JSON.parse(await request.text()) as { session?: unknown }).session; } catch { return new Response(null, { status: 400 }); }
  if (typeof session !== "string" || !uuid.test(session)) return new Response(null, { status: 400 });
  try {
    const { db } = await studentContext();
    const { error } = await db.rpc("garden_command", { p_command: "pause", p_session: session, p_plan: null, p_visible: null });
    return new Response(null, { status: error ? 409 : 204, headers: { "cache-control": "no-store" } });
  } catch {
    return new Response(null, { status: 401 });
  }
}
