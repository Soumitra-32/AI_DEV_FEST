import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Noto_Serif_Bengali } from "next/font/google";
import type { ReactNode } from "react";
import AppHeader from "@/components/AppHeader";
import BottomNav from "@/components/BottomNav";
import { LanguageProvider } from "@/components/Language";
import "./globals.css";

const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "600"], variable: "--font-hind" });
const notoSerif = Noto_Serif_Bengali({ subsets: ["bengali", "latin"], weight: ["700"], variable: "--font-noto-serif" });

export const metadata: Metadata = {
  title: "সঞ্চয় Copilot",
  description: "নিজের লেনদেন দেখে খরচ, পূর্বাভাস আর সঞ্চয়ের হিসাব — বাংলায়।",
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" className={`${hind.variable} ${notoSerif.variable}`}>
      <body className="min-h-dvh antialiased">
        <LanguageProvider>
          <AppHeader />
          <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 pt-8 pb-28 focus:outline-none md:pb-16">
            {children}
          </main>
          <BottomNav />
        </LanguageProvider>
      </body>
    </html>
  );
}
