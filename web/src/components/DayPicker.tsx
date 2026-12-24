"use client";

import { useEffect, useRef, useState } from "react";
import type { DayForecast } from "@/lib/api-types";
import { formatBDT, formatDayMonth, formatDigits, formatWeekday } from "@/lib/i18n";
import Icon from "./icons";
import { useLanguage } from "./Language";
import { FactRow, Facts } from "./ui";

/** Fourteen days side by side; pressing one shows its figures. Opens on the day that needs the most care. */
export default function DayPicker({ days }: { days: DayForecast[] }) {
  const { lang, tr } = useLanguage();
  const [picked, setPicked] = useState<string | null>(null);
  const heaviest = [...days].sort((a, b) => b.predicted_outflow_bdt - a.predicted_outflow_bdt)[0];
  const day =
    days.find((item) => item.date === picked) ?? days.find((item) => item.is_pressure_day) ?? heaviest;
  const strip = useRef<HTMLDivElement>(null);
  const shown = day?.date;

  // On a phone only half the days fit, so bring the shown one to the middle. The page itself must not move.
  useEffect(() => {
    const row = strip.current;
    const pressed = row?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (row && pressed) row.scrollLeft = pressed.offsetLeft - (row.clientWidth - pressed.offsetWidth) / 2;
  }, [shown]);

  if (!day) return null;
  const tallest = Math.max(1, ...days.flatMap((item) => [item.predicted_inflow_bdt, item.predicted_outflow_bdt]));

  return (
    <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <ul className="flex flex-wrap gap-x-5 text-sm text-muted">
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-[3px] bg-accent" />
            {tr("forecast.in")}
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-[3px] bg-hue-rest" />
            {tr("forecast.out")}
          </li>
          {days.some((item) => item.is_pressure_day) && (
            <li className="flex items-center gap-2">
              <span className="text-warn">
                <Icon name="alert" size={16} />
              </span>
              {tr("forecast.tightDay")}
            </li>
          )}
        </ul>
        <div
          ref={strip}
          role="group"
          aria-label={tr("forecast.pickDay")}
          className="relative -mx-1 mt-2 grid auto-cols-[minmax(2.75rem,1fr)] grid-flow-col overflow-x-auto p-1"
        >
          {days.map((item) => (
            <button
              key={item.date}
              type="button"
              aria-pressed={item === day}
              aria-label={[formatDayMonth(item.date, lang), item.is_pressure_day && tr("forecast.tightDay")]
                .filter(Boolean)
                .join(", ")}
              onClick={() => setPicked(item.date)}
              className="flex flex-col items-center rounded-control pt-1 pb-1.5 hover:bg-soft aria-pressed:bg-soft aria-pressed:shadow-[inset_0_0_0_2px_var(--color-ink)]"
            >
              <span className="flex h-5 items-center text-warn">
                {item.is_pressure_day && <Icon name="alert" size={16} />}
              </span>
              <span aria-hidden="true" className="flex h-36 items-end gap-[3px]">
                <Bar share={item.predicted_inflow_bdt / tallest} tone="bg-accent" />
                <Bar share={item.predicted_outflow_bdt / tallest} tone="bg-hue-rest" />
              </span>
              <span className="mt-2 text-base leading-tight font-semibold">
                {formatDigits(String(Number(item.date.slice(8, 10))), lang)}
              </span>
              <span className="text-xs opacity-75">{formatWeekday(item.date, lang)}</span>
            </button>
          ))}
        </div>
      </div>

      <div aria-live="polite" className="lg:border-l lg:border-rule lg:pl-8">
        <h3 className="text-lg">{formatDayMonth(day.date, lang)}</h3>
        {day.is_pressure_day && (
          <p className="mt-1 mb-2 flex gap-2 text-sm font-semibold text-warn">
            <span className="shrink-0">
              <Icon name="alert" size={18} />
            </span>
            {tr(`forecast.tight.${day.pressure_reason ?? "below_buffer"}`)}
          </p>
        )}
        <div className="mt-2">
          <Facts>
            <FactRow label={tr("forecast.in")} value={formatBDT(day.predicted_inflow_bdt, lang)} />
            <FactRow label={tr("forecast.out")} value={formatBDT(-day.predicted_outflow_bdt, lang)} />
            <FactRow label={tr("forecast.fee")} value={formatBDT(-day.predicted_fee_bdt, lang)} />
            {day.predicted_balance_bdt !== null && (
              <FactRow strong label={tr("forecast.dayEnd")} value={formatBDT(day.predicted_balance_bdt, lang)} />
            )}
          </Facts>
          {day.balance_low_bdt !== null && day.balance_high_bdt !== null && (
            <p className="text-sm text-muted">
              {tr("forecast.dayRange", {
                low: formatBDT(day.balance_low_bdt, lang),
                high: formatBDT(day.balance_high_bdt, lang),
              })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Bar({ share, tone }: { share: number; tone: string }) {
  return <span className={`w-3 min-h-0.5 rounded-t-[4px] ${tone}`} style={{ height: `${Math.max(0, share) * 100}%` }} />;
}
