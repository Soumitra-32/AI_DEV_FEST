"use client";

import { useId, type ReactNode } from "react";
import type { Query } from "@/lib/use-query";
import { useLanguage } from "./Language";

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-8">
      <h1 className="text-2xl md:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
    </header>
  );
}

/** One titled part of a screen, separated from the next by a ruled line. */
export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="border-t border-rule py-7">
      <h2 id={headingId} className="text-xl">
        {title}
      </h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Rows of label and amount. Put `LedgerRow`s inside. */
export function Ledger({ children }: { children: ReactNode }) {
  return <dl className="space-y-2.5">{children}</dl>;
}

export function LedgerRow({ label, value, total = false }: { label: ReactNode; value: ReactNode; total?: boolean }) {
  return (
    <div className={`flex items-baseline ${total ? "total-rule pt-2.5 font-semibold" : ""}`}>
      <dt className="ledger-label">{label}</dt>
      <dd className={`tabular text-right ${total ? "text-lg" : ""}`}>{value}</dd>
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
      className="h-2 overflow-hidden rounded-full bg-block ring-1 ring-inset ring-rule"
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${width}%` }} />
    </div>
  );
}

export function Loading({ label }: { label?: string }) {
  const { tr } = useLanguage();
  return (
    <div role="status" className="space-y-3 py-6">
      <span className="text-sm text-muted">{label ?? tr("state.loading")}</span>
      <div aria-hidden="true" className="animate-pulse space-y-3">
        <div className="h-8 w-2/5 rounded-ledger bg-block" />
        <div className="h-4 w-full rounded-ledger bg-block" />
        <div className="h-4 w-4/5 rounded-ledger bg-block" />
      </div>
    </div>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { tr } = useLanguage();
  return (
    <div role="alert" className="border-l-4 border-alert bg-block px-4 py-4">
      <p className="font-semibold">{tr("state.failed")}</p>
      <p className="mt-1 text-sm text-muted">{tr("state.failedHint")}</p>
      <button type="button" className="btn mt-3" onClick={onRetry}>
        {tr("state.retry")}
      </button>
    </div>
  );
}

/** Show the loading, failed or loaded state of one query. */
export function QueryView<T>({ query, children }: { query: Query<T>; children: (data: T) => ReactNode }) {
  if (query.data !== null) {
    return (
      <div aria-busy={query.loading} className={query.loading ? "opacity-60 transition-opacity" : undefined}>
        {children(query.data)}
      </div>
    );
  }
  return query.failed ? <LoadFailed onRetry={query.reload} /> : <Loading />;
}

/** The assumptions behind a figure, folded away until someone wants them. */
export function Explanation({ assumption, reason }: { assumption: string[]; reason?: string[] }) {
  const { tr } = useLanguage();
  return (
    <details className="group border-t border-rule py-4">
      <summary className="min-h-11 content-center font-semibold text-accent">{tr("why.title")}</summary>
      <div className="mt-2 space-y-4 text-sm">
        {reason && reason.length > 0 && (
          <div>
            <h3 className="font-sans text-sm">{tr("why.reason")}</h3>
            {reason.map((line) => (
              <p key={line} className="mt-1">
                {line}
              </p>
            ))}
          </div>
        )}
        <div>
          <h3 className="font-sans text-sm">{tr("why.assumed")}</h3>
          {assumption.map((line) => (
            <p key={line} className="mt-1">
              {line}
            </p>
          ))}
        </div>
      </div>
    </details>
  );
}

export function NotADecision() {
  const { tr } = useLanguage();
  return <p className="border-t border-rule py-5 text-sm text-muted">{tr("app.notADecision")}</p>;
}
