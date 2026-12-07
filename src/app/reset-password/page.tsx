import { AuthPage } from "@/components/auth-page";
export const dynamic = "force-dynamic";
export default function ResetPage() { return <AuthPage mode="reset" title="새 비밀번호 정하기" description="복구 메일의 링크로 들어오셨다면 새 비밀번호를 정해주세요." />; }
