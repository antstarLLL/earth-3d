import type { Metadata } from "next";
import "./globals.css";
import "@/styles/globe-ui.css";
import "@/styles/china-mode.css";
import "@/styles/atlas.css";

export const metadata: Metadata = {
  title: "天枢 · 我的旅行地图",
  description: "在三维地球和中国地图上查看旅行足迹、照片与回忆电影。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
