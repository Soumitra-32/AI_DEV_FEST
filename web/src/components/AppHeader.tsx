"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/navigation";
import { LanguageSwitch, useLanguage } from "./Language";

const ALL_NAV = [...PRIMARY_NAV, ...MORE_NAV];

export default function AppHeader() {
  const { tr } = useLanguage();
  const pathname = usePathname();
  const current = ALL_NAV.find((item) => item.href === pathname);
  const title = current ? `${tr(current.label)} · ${tr("app.name")}` : tr("app.name");

  // The build only knows the Bangla name; tabs and screen readers need the page and the language.
  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <header className="border-b border-rule">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:bg-white focus:px-3 focus:py-2"
      >
        {tr("app.skip")}
      </a>
      <p className="bg-block px-4 py-1.5 text-center text-xs text-muted">{tr("app.demo")}</p>
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="font-serif text-xl font-bold text-ink no-underline">
          {tr("app.name")}
        </Link>
        <LanguageSwitch />
      </div>
      <nav aria-label={tr("nav.label")} className="mx-auto hidden max-w-5xl px-2 md:block">
        <ul className="flex flex-wrap">
          {ALL_NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className="flex min-h-11 items-center border-b-2 border-transparent px-2.5 text-sm text-muted no-underline hover:text-ink aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent"
              >
                {tr(item.label)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
