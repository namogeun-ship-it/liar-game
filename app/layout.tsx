import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "🎭 라이어 게임",
  description: "2명부터 10명까지, 한 대의 휴대폰으로 즐기는 한국어 라이어 게임",
  openGraph: {
    title: "🎭 라이어 게임",
    description: "말 속에 숨은 한 명을 찾아라",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "라이어 게임" }],
  },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className={`${geistSans.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
