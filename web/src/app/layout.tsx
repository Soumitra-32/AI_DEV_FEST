import type { Metadata, Viewport } from "next";
import { Anek_Bangla } from "next/font/google";
import type { ReactNode } from "react";
import AppHeader from "@/components/AppHeader";
import BottomNav from "@/components/BottomNav";
import { LanguageProvider } from "@/components/Language";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

/** One family for both scripts, so a Bangla line and an English word in it look alike. */
const anek = Anek_Bangla({ subsets: ["bengali", "latin"], variable: "--font-anek" });

/** The title is set in `AppHeader`, which knows the screen and the language. */
export const metadata: Metadata = {
  description: "নিজের লেনদেন দেখে খরচ, পূর্বাভাস আর সঞ্চয়ের হিসাব — বাংলায়।",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9e9e6" },
    { media: "(prefers-color-scheme: dark)", color: "#121412" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script below sets the theme before React starts, so the server's markup differs on purpose.
    <html lang="bn" className={anek.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <LanguageProvider>
          <div className="lg:flex">
            <AppHeader />
            <main
              id="main"
              tabIndex={-1}
              className="w-full max-w-7xl min-w-0 px-4 pt-6 pb-28 focus:outline-none md:px-6 md:pb-12 lg:pl-4"
            >
              {children}
            </main>
          </div>
          <BottomNav />
        </LanguageProvider>
      </body>
    </html>
  );
}
