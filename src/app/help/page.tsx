import Link from "next/link";
export default function HelpPage() {
  return <main className="pilot-shell"><Link className="brand" href="/">✳ 공부정원</Link><section className="pilot-card"><h1>로그인이 안 되나요?</h1><p>비밀번호를 잊었다면 복구 메일로 새 비밀번호를 정할 수 있습니다.</p><Link className="primary-link" href="/forgot-password">비밀번호 찾기</Link><p>메일이 오지 않으면 받은편지함과 스팸함을 확인해주세요. 계속 해결되지 않으면 담당 선생님에게 평소 사용하던 연락 방법으로 문의해주세요.</p><p>비밀번호나 메일의 인증 링크는 전달하지 마세요.</p><p>로그인한 뒤에는 내 비공개 문의함에서 문의와 답변을 확인할 수 있습니다.</p><nav className="pilot-links"><Link href="/login">로그인으로 돌아가기</Link><Link href="/support">내 비공개 문의</Link><Link href="/guide">시험 운영·계정 삭제 안내</Link></nav></section></main>;
}
