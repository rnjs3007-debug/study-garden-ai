import Link from "next/link";
import { cookies } from "next/headers";
import { RestRoom } from "@/components/rest-room";
import { StudyNav } from "@/components/study-nav";
import "./rest.css";

export const metadata = { title: "쉼터 | 공부정원" };

// 쉼터는 DB를 쓰지 않고 로그인도 필요 없다. 선생님에게 보이는 정보도 없다.
export default async function RestPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const mode = (await searchParams).mode;
  // 로그인 쿠키가 있으면 학생 상단 메뉴를 보여준다. DB 조회·접속 기록(student_touch_seen)은 하지 않는다.
  const signedIn = (await cookies()).getAll().some(cookie => /^sb-.+-auth-token/.test(cookie.name));
  return <main className="pilot-shell rest-shell">
    <header className="pilot-heading"><Link className="brand" href="/">✳ 공부정원</Link>{!signedIn && <Link className="rest-back" href="/garden">정원으로 →</Link>}</header>
    {signedIn && <StudyNav active="rest" />}
    <section className="rest-intro"><p className="eyebrow">A QUIET CORNER</p><h1>🌿 쉼터</h1><p>잠깐 쉬어가도 괜찮아요. 여기서 한 일은 어디에도 기록되지 않아요.</p></section>
    <RestRoom initial={mode === "cards" || mode === "worry" ? mode : "breath"} />
    <aside className="rest-help" aria-labelledby="rest-help-title">
      <h2 id="rest-help-title">혼자 힘들 때는 이야기해요</h2>
      <ul>
        <li><strong>청소년상담 1388</strong> · 전화 <a href="tel:1388">1388</a> · 문자 <a href="sms:1388">1388</a> · 카카오톡 채널 ‘청소년상담1388’ (24시간)</li>
        <li><strong>자살예방 상담전화</strong> <a href="tel:109">109</a> (24시간)</li>
        <li><strong>학교 Wee클래스</strong> · 학교 상담 선생님</li>
        <li><strong>보호자나 믿을 수 있는 어른</strong></li>
      </ul>
    </aside>
  </main>;
}
