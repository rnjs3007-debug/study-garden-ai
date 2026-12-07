"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { login, signup, forgotPassword, resetPassword } from "@/app/auth/actions";

export type AuthMode = "login" | "signup" | "forgot" | "reset";
const labels = { login: "로그인", signup: "가입 확인 메일 받기", forgot: "비밀번호 재설정 메일 받기", reset: "새 비밀번호 저장" };
const actions = { login, signup, forgot: forgotPassword, reset: resetPassword };

export function AuthForm({ mode }: { mode: AuthMode }) {
  const [state, action, pending] = useActionState(actions[mode], { message: "" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  if ((mode === "signup" || mode === "forgot") && state.ok) {
    return <div className="pilot-form pilot-mail-next">
      <p role="status" aria-live="polite" className="pilot-success">메일을 확인해주세요</p>
      <p>{state.message}</p>
      <ol><li>받은편지함과 스팸함을 확인해주세요.</li><li>메일이 도착했다면 안내된 링크를 열어주세요.</li><li>{mode === "signup" ? "메일 링크에서 가입 확인을 마친 뒤 내 공부 계획으로 이동해주세요." : "메일 링크에서 새 비밀번호를 저장한 뒤 새 비밀번호로 로그인해주세요."}</li></ol>
      <Link className="primary-link" href="/login" prefetch={false}>로그인 화면으로 이동</Link>
      <form action={mode === "signup" ? "/signup" : "/forgot-password"} method="get"><button className="secondary" type="submit">이메일을 다시 입력하기</button></form>
    </div>;
  }
  if (mode === "reset" && state.ok) {
    return <div className="pilot-form">
      <p role="status" aria-live="polite" className="pilot-success">비밀번호 변경이 완료되었습니다.</p>
      <p>아래 버튼을 눌러 공부 계획으로 이동하세요. 다음 로그인부터 새 비밀번호를 사용해주세요.</p>
      {/* Load a fresh document with the updated auth cookies, without prefetched router state. */}
      <form action="/plans" method="get"><button type="submit">내 공부 계획 열기 →</button></form>
      <Link href="/login" prefetch={false}>로그인 화면으로 이동</Link>
    </div>;
  }
  return (
    <form action={action} className="pilot-form">
      {mode !== "reset" && <label>이메일<input name="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
      {mode !== "forgot" && <label>{mode === "reset" ? "새 비밀번호" : "비밀번호"}<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? 1 : 12} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
      {(mode === "signup" || mode === "reset") && <><p className="muted">비밀번호는 12~128자로 정해주세요. 이메일 계정과 다른 비밀번호를 권합니다.</p><label>비밀번호 확인<input name="password_confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label></>}
      <p role="status" aria-live="polite" className={state.ok ? "pilot-success" : "pilot-message"}>{state.message}</p>
      <button type="submit" disabled={pending}>{pending ? "처리 중…" : labels[mode]}</button>
      <nav aria-label="계정 메뉴" className="pilot-links"><Link href="/login">로그인</Link><Link href="/signup">{mode === "login" ? "처음이라면 회원가입" : "회원가입"}</Link><Link href="/forgot-password">비밀번호를 잊었나요?</Link></nav>
    </form>
  );
}
