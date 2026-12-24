"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { fetchIdentity } from "@/lib/api";
import { districtName, personaName } from "@/lib/labels";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/navigation";
import { useQuery } from "@/lib/use-query";
import Icon from "./icons";
import { LanguageSwitch, useLanguage } from "./Language";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

const ALL_NAV = [...PRIMARY_NAV, ...MORE_NAV];

/** A top bar on phones and tablets; from laptop width up, a menu down the left side. */
export default function AppHeader() {
  const { tr } = useLanguage();
  const pathname = usePathname();
  const current = ALL_NAV.find((item) => item.href === pathname);
  const title = current ? `${tr(current.label)} · ${tr("app.name")}` : tr("app.name");

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-3 md:px-6 lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:flex-nowrap lg:items-stretch lg:justify-start lg:gap-5 lg:overflow-y-auto lg:py-6 lg:pr-2.5 lg:pl-4.5">
      <title>{title}</title>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-4 focus:z-50 focus:rounded-control focus:bg-card focus:px-3 focus:py-2"
      >
        {tr("app.skip")}
      </a>
      <Link href="/" className="flex min-h-11 items-center gap-2 text-xl font-bold tracking-tight lg:min-h-0 lg:px-3">
        <Logo />
        {tr("app.name")}
      </Link>
      <div className="flex gap-2 lg:order-last lg:px-3">
        <LanguageSwitch />
        <ThemeToggle />
      </div>
      <Person />
      <nav aria-label={tr("nav.label")} className="hidden w-full overflow-x-auto [scrollbar-width:none] md:block lg:mb-auto">
        <ul className="flex gap-0.5 lg:flex-col">
          {ALL_NAV.map((item) => (
            <li key={item.href}>
              <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined} className="nav-link">
                <Icon name={item.icon} size={18} />
                {tr(item.label)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p className="w-full text-xs text-muted lg:px-3">{tr("app.demo")}</p>
    </header>
  );
}

/** Whose money this is. A failed request only leaves the line empty: every screen reports its own. */
function Person() {
  const { lang } = useLanguage();
  const { data } = useQuery("identity", fetchIdentity);
  const about = data && [data.persona && personaName(data.persona, lang), data.district && districtName(data.district, lang)];
  return (
    <p className="hidden min-h-11 px-3 text-sm leading-snug lg:block">
      {data && about && (
        <>
          <b className="block font-semibold">{lang === "bn" ? data.name_bn : data.name_en}</b>
          <span className="text-muted">{about.filter(Boolean).join(", ")}</span>
        </>
      )}
    </p>
  );
}
