"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/navigation";
import Icon, { type IconName } from "./icons";
import { useLanguage } from "./Language";

const TAB =
  "group flex min-h-15 w-full flex-col items-center justify-center gap-0.5 text-xs text-muted aria-[current=page]:font-semibold aria-[current=page]:text-ink";

/** The dark pill marks the current screen, as in the menu on wider screens. */
function TabIcon({ name }: { name: IconName }) {
  return (
    <span className="flex h-7 w-13 items-center justify-center rounded-control group-aria-[current=page]:bg-ink group-aria-[current=page]:text-page">
      <Icon name={name} size={20} />
    </span>
  );
}

/** Phone navigation. From tablet width up, the header shows every screen instead. */
export default function BottomNav() {
  const { tr } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const container = useRef<HTMLElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const inMore = MORE_NAV.some((item) => item.href === pathname);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      moreButton.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <nav
      ref={container}
      aria-label={tr("nav.label")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {open && (
        <ul id={menuId} className="border-b border-rule px-3 py-2">
          {MORE_NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                onClick={() => setOpen(false)}
                className="nav-link min-h-12"
              >
                <Icon name={item.icon} size={20} />
                {tr(item.label)}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ul className="grid grid-cols-5">
        {PRIMARY_NAV.map((item) => (
          <li key={item.href}>
            <Link href={item.href} aria-current={pathname === item.href ? "page" : undefined} className={TAB}>
              <TabIcon name={item.icon} />
              {tr(item.label)}
            </Link>
          </li>
        ))}
        <li>
          <button
            ref={moreButton}
            type="button"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            aria-current={inMore ? "page" : undefined}
            onClick={() => setOpen(!open)}
            className={TAB}
          >
            <TabIcon name="more" />
            {tr("nav.more")}
          </button>
        </li>
      </ul>
    </nav>
  );
}
