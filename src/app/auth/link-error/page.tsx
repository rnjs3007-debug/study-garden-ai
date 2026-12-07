import Link from "next/link";
export default function LinkErrorPage() {
  return <main className="pilot-shell"><section className="pilot-card"><h1>링크를 확인할 수 없습니다</h1><p>링크가 만료되었거나 이미 사용되었을 수 있습니다. 새 메일을 요청해주세요.</p><nav className="pilot-links"><Link href="/signup">가입 메일 다시 요청</Link><Link href="/forgot-password">복구 메일 다시 요청</Link><Link href="/login">로그인</Link></nav></section></main>;
}
