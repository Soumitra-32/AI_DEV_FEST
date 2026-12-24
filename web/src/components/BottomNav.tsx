"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/navigation";
import Icon from "./icons";
import { useLanguage } from "./Language";

const TAB =
  "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 border-t-2 border-transparent text-xs text-muted no-underline aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent";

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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {open && (
        <ul id={menuId} className="border-b border-rule px-4 py-2">
          {MORE_NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                onClick={() => setOpen(false)}
                className="flex min-h-12 items-center text-ink no-underline aria-[current=page]:font-semibold aria-[current=page]:text-accent"
              >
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
              <Icon name={item.icon} size={22} />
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
            <Icon name="more" size={22} />
            {tr("nav.more")}
          </button>
        </li>
      </ul>
    </nav>
  );
}
