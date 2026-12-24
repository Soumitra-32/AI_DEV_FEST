"use client";

import Link from "next/link";
import type { ForecastResponse } from "@/lib/api-types";
import { balanceLine } from "@/lib/balance-line";
import { formatBDT, formatDayMonth } from "@/lib/i18n";
import { balanceSplit } from "@/lib/money-parts";
import { PartsBar } from "./bars";
import Icon from "./icons";
import { useLanguage } from "./Language";
import { Figure } from "./ui";

/** The one figure most people open the app for, then why it is not simply the whole balance. */
export default function SafeToSpend({ forecast }: { forecast: ForecastResponse }) {
  const { lang, tr } = useLanguage();
  const safe = forecast.safe_to_spend;
  const lastDay = forecast.days.at(-1)?.date;
  const split = balanceSplit(forecast);
  return (
    <section className="card">
      <div className="grid gap-x-12 gap-y-7 md:grid-cols-2">
        <div>
          {safe && lastDay && (
            <>
              <h2 className="mb-2">{tr("safe.title")}</h2>
              <Figure>{formatBDT(safe.amount_bdt, lang)}</Figure>
              <p className="mt-3 max-w-md text-muted">
                {tr(safe.amount_bdt > 0 ? "safe.until" : "safe.none", { date: formatDayMonth(lastDay, lang) })}
              </p>
            </>
          )}
          <Link href="/forecast" className="btn btn-primary mt-5">
            {tr("home.seeForecast")}
            <Icon name="arrow" size={18} />
          </Link>
        </div>
        <ComingDays forecast={forecast} />
      </div>
      {split && (
        <div className="mt-6 border-t border-rule pt-5">
          <h2>{tr("safe.splitTitle", { balance: formatBDT(split.totalBdt, lang) })}</h2>
          <p className="mt-1 mb-4 text-sm text-muted">{tr("safe.splitNote")}</p>
          <PartsBar
            label={tr("safe.splitTitle", { balance: formatBDT(split.totalBdt, lang) })}
            parts={split.parts.map(({ key, amountBdt }) => ({
              key,
              size: amountBdt,
              label: tr(key === "free" ? "safe.part.free" : key === "buffer" ? "safe.part.buffer" : "safe.part.usual"),
              value: formatBDT(amountBdt, lang),
            }))}
          />
        </div>
      )}
    </section>
  );
}

/** The next days at a glance. The drawing is decorative: the text around it says what it shows. */
function ComingDays({ forecast }: { forecast: ForecastResponse }) {
  const { lang, tr } = useLanguage();
  const { days, safe_to_spend: safe } = forecast;
  const drawn = balanceLine(days, safe?.lowest_date ?? null);
  const first = days[0];
  const last = days.at(-1);
  if (!drawn || !first || !last) return null;
  return (
    <figure className="flex min-w-0 flex-col">
      <ul className="flex flex-wrap gap-x-5 text-sm text-muted">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="w-5 border-t-3 border-accent" />
          {tr("forecast.balanceLine")}
        </li>
        {drawn.band && (
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-5 rounded-[2px] bg-accent/20" />
            {tr("forecast.rangeBand")}
          </li>
        )}
      </ul>
      <div aria-hidden="true" className="relative mt-2 min-h-28 flex-1 border-b border-rule">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full text-accent">
          {drawn.band && <path d={drawn.band} fill="currentColor" fillOpacity={0.18} />}
          <path d={drawn.line} fill="none" stroke="currentColor" strokeWidth={3} vectorEffect="non-scaling-stroke" />
        </svg>
        {drawn.marker && (
          <span
            className="absolute size-3.5 -translate-1/2 rounded-full border-2 border-card bg-ink"
            style={{ left: `${drawn.marker.x}%`, top: `${drawn.marker.y}%` }}
          />
        )}
      </div>
      <p aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-muted">
        {[first, last].map((day) => (
          <span key={day.date}>{formatDayMonth(day.date, lang)}</span>
        ))}
      </p>
      {safe && (
        <figcaption className="mt-1 flex items-baseline gap-2 text-sm">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-ink" />
          <span className="flex-1">
            {tr(safe.basis === "range" ? "safe.lowest" : "safe.lowestSingle", {
              date: formatDayMonth(safe.lowest_date, lang),
            })}
          </span>
          <strong className="font-semibold">{formatBDT(safe.lowest_balance_bdt, lang)}</strong>
        </figcaption>
      )}
    </figure>
  );
}
