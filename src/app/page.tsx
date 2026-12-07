import { StudyPreview } from "@/components/study-preview";
import Link from "next/link";
import { HomeAccountNav } from "@/components/home-account-nav";
import { loadStudentHome, StudentHome } from "@/components/student-home";

export const dynamic = "force-dynamic";

function GardenIllustration() {
  return (
    <svg className="garden-art" viewBox="0 0 480 300" role="img" aria-label="따뜻한 햇살 아래 싹이 자라는 작은 정원">
      <circle cx="363" cy="69" r="34" fill="#e8cf80" />
      <path d="M24 205 Q126 101 243 184 Q364 106 470 205 V300 H24Z" fill="#dce4cc" />
      <path d="M0 243 Q121 164 247 230 Q350 183 480 222 V300 H0Z" fill="#bdcfa8" />
      <ellipse cx="243" cy="256" rx="113" ry="25" fill="#9eaf8b" opacity=".45" />
      <path d="M177 216 H305 L292 267 Q241 286 190 267Z" fill="#b87c5e" />
      <ellipse cx="241" cy="217" rx="65" ry="19" fill="#d49a75" />
      <ellipse cx="241" cy="216" rx="53" ry="12" fill="#6e503d" />
      <path d="M242 215 Q252 153 236 115" fill="none" stroke="#496348" strokeWidth="7" strokeLinecap="round" />
      <path d="M242 178 Q177 182 169 126 Q227 116 242 178Z" fill="#6c8b58" />
      <path d="M244 154 Q294 156 310 100 Q252 98 244 154Z" fill="#486e4b" />
      <path d="M237 124 Q203 106 218 69 Q253 83 237 124Z" fill="#86a06b" />
      <path d="M84 260 V222 M84 242 Q64 238 64 224 M84 234 Q104 230 105 214" fill="none" stroke="#78916a" strokeWidth="4" strokeLinecap="round" />
      <path d="M383 267 V236 M383 252 Q366 249 364 235 M383 246 Q399 245 403 231" fill="none" stroke="#78916a" strokeWidth="4" strokeLinecap="round" />
      <g fill="#f7f3e7"><circle cx="126" cy="211" r="4" /><circle cx="353" cy="213" r="4" /><circle cx="330" cy="270" r="3" /></g>
    </svg>
  );
}

export default async function Home() {
  // 로그인한 학생에게는 체험용 대신 오늘 할 일을, 그 밖의 방문자에게만 체험용을 보여준다.
  const student = await loadStudentHome();
  return (
    <>
      <a className="skip-link" href="#main">본문으로 건너뛰기</a>
      <header className="site-header"><Link className="brand" href="/" aria-label="공부정원 홈"><span aria-hidden="true">✳</span> 공부정원</Link><HomeAccountNav /></header>
      <main id="main">
        <section className="hero" aria-labelledby="welcome">
          <div className="hero-copy"><p className="eyebrow">YOUR OWN PACE, YOUR OWN GARDEN</p><h1 id="welcome">오늘의 작은 공부가<br />내일의 정원이 되도록.</h1><p>혼자서도 성장하고, 함께라서 더 꾸준해지는 공부 공간.<br className="desktop-break" /> 나만의 속도로, 오늘의 목표 하나부터 시작해요.</p><div className="hero-actions">{student ? <><Link className="primary-link" href="/garden">정원에서 공부하기 <span aria-hidden="true">↗</span></Link><Link className="secondary-link" href="/plans">내 알림장</Link></> : <><Link className="primary-link" href="/plans">내 공부 계획 시작하기 <span aria-hidden="true">↗</span></Link><a className="secondary-link" href="#plans">가입 없이 체험하기</a></>}</div></div>
          <div className="hero-garden"><GardenIllustration /><p>서두르지 않아도 괜찮아요. 조금씩 자라고 있으니까요.</p></div>
        </section>
        <div className="content-grid">
          {student ? <StudentHome data={student} /> : <StudyPreview />}
          <aside className="side-panel" aria-labelledby="space-heading">
            <p className="eyebrow">A SPACE TO GROW</p><h2 id="space-heading">공부할 마음을 위한 공간</h2>
            <Link href="/garden" className="space-card green"><span className="space-icon" aria-hidden="true">❋</span><div><h3>나의 공부정원</h3><p>타이머를 켜고, 오늘의 작은 성장을 쌓아요.</p></div><span className="tag">무음</span></Link>
            <Link href="/homework" className="space-card library"><span className="space-icon" aria-hidden="true">▤</span><div><h3>숙제 알림장</h3><p>학원·과외 숙제를 날짜별로 적고, 선생님 숙제도 확인해요.</p></div><span className="tag">학생용</span></Link>
            <Link href="/rest" className="space-card rest"><span className="space-icon" aria-hidden="true">🌿</span><div><h3>쉼터</h3><p>숨 고르기, 응원 카드, 걱정 날려보내기. 아무것도 기록되지 않아요.</p></div><span className="tag">1분</span></Link>
            {!student && <p className="demo-note">개인 기록은 로그인 후 이용할 수 있어요.</p>}
            <div className="garden-note"><span aria-hidden="true">↗</span><div><h3>비교보다, 나의 성장</h3><p>다른 사람의 순위 대신<br />어제보다 쌓인 나의 성취를 바라봐요.</p></div></div>
          </aside>
        </div>
        {!student && <section className="development-note" aria-labelledby="preview-heading"><h2 id="preview-heading">작은 시작을 함께해요</h2><p>위의 예시 계획은 저장되지 않는 체험용이에요. 로그인하면 내 숙제와 공부 시간, 선생님 숙제를 볼 수 있어요. 가입은 선생님이 이메일을 등록해준 뒤에 할 수 있어요.</p></section>}
      </main>
      <footer className="site-footer"><span>공부정원 <span aria-hidden="true">·</span> STUDY GARDEN</span><span>꾸준함도, 나의 속도로.</span></footer>
    </>
  );
}
