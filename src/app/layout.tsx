import type { Metadata } from "next";
import "./globals.css";
import "@/styles/globe-ui.css";
import "@/styles/china-mode.css";

export const metadata: Metadata = {
  title: "天枢 · TIANSHU — 寰宇星图与立体山河沙盘",
  description: "沉浸式 WebGL 三维地球、立体山河浮雕、星尘粒子地形与城市旅行影像星图",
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
