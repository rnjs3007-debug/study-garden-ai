"use client";
import Link from "next/link";
export default function PlansError({ reset }: { reset: () => void }) {
  return <main className="pilot-shell"><section className="pilot-card"><h1>계획을 불러오지 못했습니다</h1><p>잠시 후 다시 시도해주세요. 저장되지 않은 변경은 완료된 것으로 표시하지 않습니다.</p><button onClick={reset}>다시 시도</button><Link href="/login">로그인 화면</Link></section></main>;
}
