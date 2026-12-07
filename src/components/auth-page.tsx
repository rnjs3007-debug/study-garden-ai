import Link from "next/link";
import { AuthForm, type AuthMode } from "./auth-form";
import { supabaseConfig } from "@/lib/supabase/config";

export function SetupNotice() {
  return <section className="pilot-card"><h1>로그인 서비스를 준비 중입니다</h1><p>아직 계정과 저장 서비스를 연결하지 않았습니다. 연결이 준비되면 개인 계획을 사용할 수 있습니다.</p><Link className="primary-link" href="/">체험 화면으로 돌아가기</Link></section>;
}

export function AuthPage({ mode, title, description }: { mode: AuthMode; title: string; description: string }) {
  return <main className="pilot-shell"><Link className="brand" href="/">✳ 공부정원</Link>{supabaseConfig() ? <section className="pilot-card"><h1>{title}</h1><p>{description}</p><AuthForm mode={mode} /><nav className="pilot-links" aria-label="로그인 도움"><Link href="/help">로그인이 안 되나요?</Link><Link href="/guide">시험 운영·계정 삭제 안내</Link></nav></section> : <SetupNotice />}</main>;
}
