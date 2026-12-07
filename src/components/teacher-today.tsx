// 선생님 '오늘 학생 현황'(2026-11-12 사용자 승인 범위):
// 연결된 학생의 오늘 접속 여부·마지막 접속 시각, 오늘 정원 집중 시간 합계, 지금 공부 중인지만 표시한다.
// 계획·숙제 내용, 완료율은 서버 함수가 반환하지 않는다. 지난 날짜는 teacher-day.tsx(2026-12-07 승인 범위)에서 따로 본다.
export type TodayRow = { link_id: string; student_label: string; seen_today_at: string | null; focus_seconds_today: number | string; studying: boolean };

// 한국 시간은 서머타임이 없어 UTC+9로 직접 계산한다(실행 환경의 ICU 언어 데이터에 좌우되지 않게).
export function formatSeoulTime(value: string) {
  const seoul = new Date(Date.parse(value) + 9 * 60 * 60 * 1000);
  const hour = seoul.getUTCHours();
  return `${hour < 12 ? "오전" : "오후"} ${hour % 12 || 12}:${String(seoul.getUTCMinutes()).padStart(2, "0")}`;
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}시간 ${minutes % 60}분` : `${minutes}분`;
}

export function TeacherToday({ rows, failed }: { rows: TodayRow[]; failed: boolean }) {
  return <section className="pilot-card teacher-today" aria-labelledby="teacher-today-title">
    <h2 id="teacher-today-title">오늘 학생 현황</h2>
    <p className="muted">오늘(한국 시간) 접속 여부와 정원 타이머로 기록한 공부 시간만 보여요. 학생의 개인 알림장 내용은 볼 수 없어요. 지난 날짜는 아래 ‘날짜별 공부 기록’에서 확인해요.</p>
    {failed ? <p role="alert" className="pilot-message">오늘 현황을 불러오지 못했습니다. 잠시 후 새로고침해주세요.</p>
      : rows.length === 0 ? <p className="pilot-empty">연결된 학생이 없어요.</p>
      : <ul className="teacher-today-list">{rows.map(row => <li key={row.link_id}>
        <strong>{row.student_label}</strong>
        <span>{row.seen_today_at ? `오늘 ${formatSeoulTime(row.seen_today_at)} 접속` : "오늘 접속 전"}</span>
        <span>공부 {formatDuration(Number(row.focus_seconds_today))}</span>
        {row.studying && <span className="tag teacher-studying">공부 중</span>}
      </li>)}</ul>}
  </section>;
}
