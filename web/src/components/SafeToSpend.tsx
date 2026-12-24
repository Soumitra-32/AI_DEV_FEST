"use client";

import type { ForecastResponse } from "@/lib/api-types";
import { formatBDT, formatDayMonth, formatPercent } from "@/lib/i18n";
import { useLanguage } from "./Language";
import { Ledger, LedgerRow } from "./ui";

/** The one figure most people open the app for, with the subtraction behind it. */
export default function SafeToSpend({ forecast, detailed = false }: { forecast: ForecastResponse; detailed?: boolean }) {
  const { lang, tr } = useLanguage();
  const { safe_to_spend: safe, range } = forecast;
  const lastDay = forecast.days.at(-1)?.date;
  if (!safe || !lastDay) return null;

  const until = formatDayMonth(lastDay, lang);
  const lowest = formatDayMonth(safe.lowest_date, lang);
  return (
    <div>
      <h2 className="font-sans text-base font-semibold">{tr("safe.title")}</h2>
      <p className="tabular mt-1 font-serif text-4xl font-bold md:text-5xl">{formatBDT(safe.amount_bdt, lang)}</p>
      <p className="mt-2 text-muted">{tr(safe.amount_bdt > 0 ? "safe.until" : "safe.none", { date: until })}</p>
      {detailed && (
        <div className="mt-5">
          <Ledger>
            <LedgerRow
              label={tr(safe.basis === "range" ? "safe.lowest" : "safe.lowestSingle", { date: lowest })}
              value={formatBDT(safe.lowest_balance_bdt, lang)}
            />
            <LedgerRow label={tr("safe.buffer")} value={formatBDT(-safe.safety_buffer_bdt, lang)} />
            <LedgerRow total label={tr("safe.result")} value={formatBDT(safe.amount_bdt, lang)} />
          </Ledger>
          {range && safe.basis === "range" && (
            <p className="mt-3 text-sm text-muted">
              {tr("safe.caution", { held: formatPercent(range.floor_held_pct, lang).replace("%", "") })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
