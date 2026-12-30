import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "협찬노트", template: "%s | 협찬노트" },
  description: "블로그 협찬 일정과 글 초안을 한곳에서 관리합니다.",
  applicationName: "협찬노트",
  appleWebApp: { capable: true, title: "협찬노트", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // CSP nonce를 적용하려면 요청마다 렌더링해야 한다
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
