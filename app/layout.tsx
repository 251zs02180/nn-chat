import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NNチャット | みんなの広場",
  description: "ログイン・投稿・削除・会話の保存ができるチャットルーム。",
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
    <html lang="ja">
      <body className="antialiased">{children}</body>
    </html>
  );
}
