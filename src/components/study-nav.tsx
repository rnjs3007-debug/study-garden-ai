import Link from "next/link";
import { HelpButton } from "@/components/help-button";

// 학생 상단 메뉴. 쉼터는 2026-12-07 사용자 요청으로 추가했다(쉼터 이동·사용은 기록하지 않음).
const items = [
  { key: "plans", href: "/plans", label: "내 알림장", icon: "▤" },
  { key: "garden", href: "/garden", label: "공부정원", icon: "❀" },
  { key: "homework", href: "/homework", label: "선생님 숙제", icon: "▢" },
  { key: "rest", href: "/rest", label: "쉼터", icon: "☘" },
  { key: "support", href: "/support", label: "내 문의", icon: "♡" },
] as const;

export function StudyNav({ active }: { active: typeof items[number]["key"] }) {
  return <><nav className="study-nav" aria-label="학생 메뉴">{items.map(item =>
    <Link key={item.key} href={item.href} aria-current={active === item.key ? "page" : undefined}>
      <span aria-hidden="true">{item.icon}</span>{item.label}
    </Link>)}
  </nav><HelpButton /></>;
}
