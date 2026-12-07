// 화면 왼쪽 아래(오른쪽은 운영 사이트의 Netlify 표시와 겹침) '사용법' 버튼. 누르면 4줄 설명이 열린다(스크립트 없이 details 사용).
export function HelpButton() {
  return <details className="help-fab">
    <summary aria-label="사용법 보기">사용법</summary>
    <div className="help-panel" role="note" aria-label="공부정원 사용법">
      <p>📒 <strong>내 알림장</strong>에 숙제를 날짜별로 적어요. 선생님 숙제는 📌로 함께 보여요.</p>
      <p>🌱 <strong>공부정원</strong>에서 숙제를 고르고 타이머를 켠 뒤, 끝나면 ‘공부 마치고 저장’을 눌러요.</p>
      <p>✅ 끝낸 숙제는 체크해요. 학원에서 한 시간은 ‘걸린 시간’에 적으면 돼요.</p>
      <p>🔒 선생님은 접속 여부, 날짜별 공부 시간 합계, 선생님 숙제 완료 여부만 볼 수 있어요.</p>
    </div>
  </details>;
}
