"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import type { Query } from "@/lib/use-query";
import Icon from "./icons";
import { useLanguage } from "./Language";

/** The top of a screen. Once the figures are in, the title says what they mean. */
export function PageHeader({
  title,
  note,
  children,
}: {
  title: string;
  /** `null` keeps the line free, so the page does not jump when the note arrives. */
  note?: string | null;
  children?: ReactNode;
}) {
  return (
    <header className="mb-5">
      <h1>{title}</h1>
      {note !== undefined && <p className="mt-1.5 max-w-3xl text-muted">{note ?? "\u00a0"}</p>}
      {children}
    </header>
  );
}

/** A white card on the grey page. Cards never go inside cards. */
export function Card({
  title,
  note,
  link,
  className = "",
  children,
}: {
  title: string;
  note?: string;
  /** Where the rest of this subject lives. */
  link?: { href: string; label: string };
  className?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={`card ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id={headingId}>{title}</h2>
        {link && (
          <Link href={link.href} className="link-btn -my-2.5">
            {link.label}
          </Link>
        )}
      </div>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** The one figure a screen leads with. */
export function Figure({ children, unit }: { children: ReactNode; unit?: string }) {
  return (
    <p className="text-6xl leading-none font-semibold tracking-tight lg:text-7xl">
      {children}
      {unit && <span className="ml-2 text-lg font-normal tracking-normal text-muted">{unit}</span>}
    </p>
  );
}

export function Kpis({ children }: { children: ReactNode }) {
  return <ul className="cards sm:grid-cols-3">{children}</ul>;
}

export function Kpi({ label, value, children }: { label: ReactNode; value: string; children?: ReactNode }) {
  return (
    <li className="card">
      <span className="block text-sm text-muted">{label}</span>
      <strong className="mt-1 block text-3xl leading-tight font-semibold tracking-tight">{value}</strong>
      {children && <span className="mt-1 block text-sm text-muted">{children}</span>}
    </li>
  );
}

/** Rows of label and amount. Put `FactRow`s inside. */
export function Facts({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-rule border-t border-rule">{children}</dl>;
}

export function FactRow({ label, value, strong = false }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-6 py-2.5 ${strong ? "font-semibold" : ""}`}>
      <dt>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

export function Meter({ percent, label }: { percent: number; label: string }) {
  const width = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      className="h-3.5 overflow-hidden rounded-[4px] bg-accent/20"
    >
      <div className="bars h-full bg-accent" style={{ width: `${width}%` }} />
    </div>
  );
}

/** Holds the space of a card's content, so the page does not jump when it arrives. */
export function Loading({ rows = 3, figure = false }: { rows?: number; figure?: boolean }) {
  const { tr } = useLanguage();
  return (
    <div role="status">
      <span className="text-sm text-muted">{tr("state.loading")}</span>
      <div aria-hidden="true" className="mt-3 animate-pulse space-y-3">
        {figure && <div className="mb-6 h-16 w-60 max-w-full rounded-control bg-soft" />}
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="flex h-7 items-center justify-between">
            <span className="h-4 w-2/5 rounded-[4px] bg-soft" />
            <span className="h-4 w-1/5 rounded-[4px] bg-soft" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { tr } = useLanguage();
  return (
    <div role="alert">
      <p className="flex items-center gap-2 font-semibold text-alert">
        <Icon name="alert" size={20} />
        {tr("state.failed")}
      </p>
      <p className="mt-1 text-sm text-muted">{tr("state.failedHint")}</p>
      <button type="button" className="btn mt-3" onClick={onRetry}>
        {tr("state.retry")}
      </button>
    </div>
  );
}

/** Show the loading, failed or loaded state of one query. */
export function QueryView<T>({
  query,
  loading = <Loading />,
  children,
}: {
  query: Query<T>;
  loading?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== null) {
    return (
      <div aria-busy={query.loading} className={query.loading ? "opacity-60 transition-opacity" : undefined}>
        {children(query.data)}
      </div>
    );
  }
  return query.failed ? <LoadFailed onRetry={query.reload} /> : loading;
}

/** Something most people skip, folded into one line. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="card group py-1.5!">
      <summary className="row-btn font-semibold">
        <span className="flex-1">{title}</span>
        <span className="transition-transform group-open:rotate-90">
          <Icon name="chevron" size={18} />
        </span>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

/** The assumptions behind a figure. */
export function Explanation({ assumption, reason = [] }: { assumption: string[]; reason?: string[] }) {
  const { tr } = useLanguage();
  const part = (title: string, lines: string[]) =>
    lines.length > 0 && (
      <div>
        <h3>{title}</h3>
        {lines.map((line) => (
          <p key={line} className="mt-1 max-w-3xl text-muted">
            {line}
          </p>
        ))}
      </div>
    );
  return (
    <Fold title={tr("why.title")}>
      <div className="space-y-4 text-sm">
        {part(tr("why.reason"), reason)}
        {part(tr("why.assumed"), assumption)}
      </div>
    </Fold>
  );
}
