import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { WorkspaceProvider } from "@/hooks/use-workspace";
import "./globals.css";

export const metadata: Metadata = {
  title: "CofoundX — Multimodal AI Co-Founder & Startup Operating System",
  description:
    "Context-aware AI Co-Founder and Startup Operating System for early-stage founders.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-black text-white">
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}
