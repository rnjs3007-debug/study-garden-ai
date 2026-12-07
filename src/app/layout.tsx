import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "공부정원 | 나의 속도로 자라는 공부",
  description: "혼자서도 성장하고, 함께라서 더 꾸준해지는 공부 공간. 공부정원 개발 미리보기.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
