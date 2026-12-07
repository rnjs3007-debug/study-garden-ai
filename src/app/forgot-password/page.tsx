import { AuthPage } from "@/components/auth-page";
export const dynamic = "force-dynamic";
export default function ForgotPage() { return <AuthPage mode="forgot" title="비밀번호 재설정" description="가입할 때 사용한 이메일로 새 비밀번호를 정하는 링크를 보내드립니다." />; }
