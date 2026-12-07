// 선생님 '날짜별 공부 기록'(2026-12-07 사용자 승인, 2026-11-12 공개 범위의 확장):
// 연결된 학생마다 고른 날짜(한국 시간)의 정원 공부 시간 합계와, 선생님 본인이 낸 그날 마감 숙제의
// 개수·완료 개수·숙제별 제목과 완료 여부만 표시한다. 연결 전 날짜는 서버가 값을 주지 않는다.
// 개인 알림장, 과목·할 일별 시간, 접속 이력은 서버 함수가 반환하지 않으므로 여기서도 다루지 않는다.
import { formatDuration } from "@/components/teacher-today";

export type DayHomework = { id: string; title: string; done: boolean };
export type DayRow = {
  link_id: string;
  student_label: string;
  connected_on: string;
  visible: boolean;
  focus_seconds: number | string | null;
  homework_due: number | null;
  homework_done: number | null;
  homework: DayHomework[] | null;
};

export function formatMonthDay(value: string) {
  const [, month, day] = value.split("-").map(Number);
  return `${month}월 ${day}일`;
}

// 1분이 안 되는 기록은 "0분"(기록 없음)과 구분한다.
export function dayFocusLabel(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return safe === 0 ? "0분" : safe < 60 ? "1분 미만" : formatDuration(safe);
}

export function dayHomeworkSummary(row: Pick<DayRow, "homework_due" | "homework_done">) {
  const due = row.homework_due ?? 0;
  return due === 0 ? "마감 숙제 없음" : `숙제 ${row.homework_done ?? 0} / ${due} 완료`;
}

export function TeacherDay({ date, today, rows, failed }: { date: string; today: string; rows: DayRow[]; failed: boolean }) {
  const future = date > today;
  return <section className="pilot-card teacher-day" aria-labelledby="teacher-day-title">
    <h2 id="teacher-day-title">날짜별 공부 기록</h2>
    <p className="muted">고른 날짜(한국 시간)에 정원 타이머로 공부한 시간 합계와, 선생님이 낸 그날 마감 숙제의 완료 여부만 보여요. 한 번의 타이머는 최대 4시간까지, 시작한 날 기록으로 계산해요. 연결하기 전 날짜와 학생의 개인 알림장은 볼 수 없어요.</p>
    <form action="/teacher" className="pilot-date"><label>기록 날짜<input name="date" type="date" required defaultValue={date} min="2000-01-01" max={today} /></label><button>기록 보기</button></form>
    <p className="teacher-day-date">{formatMonthDay(date)} 기록</p>
    {future ? <p className="pilot-empty">아직 오지 않은 날짜예요. 오늘이나 지난 날짜를 골라주세요.</p>
      : failed ? <p role="alert" className="pilot-message">날짜별 기록을 불러오지 못했습니다. 잠시 후 새로고침해주세요.</p>
      : rows.length === 0 ? <p className="pilot-empty">연결된 학생이 없어요.</p>
      : <ul className="teacher-today-list teacher-day-list">{rows.map(row => <li key={row.link_id}>
        <strong>{row.student_label}</strong>
        {!row.visible ? <span>{formatMonthDay(row.connected_on)}에 연결해서, 그 전 날짜 기록은 볼 수 없어요.</span> : <>
          <span>공부 {dayFocusLabel(Number(row.focus_seconds ?? 0))}</span>
          <span>{dayHomeworkSummary(row)}</span>
          {Number(row.focus_seconds ?? 0) === 0 && (row.homework_due ?? 0) === 0 && <span className="teacher-day-empty">이 날은 정원 공부 기록과 마감 숙제가 없어요.</span>}
          {(row.homework?.length ?? 0) > 0 && <ul className="teacher-day-homework" aria-label={`${row.student_label} 숙제 목록`}>
            {row.homework!.map(item => <li key={item.id} data-done={item.done}>
              <span aria-hidden="true">{item.done ? "✓" : "○"}</span> {item.title} <em>{item.done ? "완료" : "미완료"}</em>
            </li>)}
          </ul>}
        </>}
      </li>)}</ul>}
  </section>;
}
