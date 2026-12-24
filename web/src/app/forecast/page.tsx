"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import Feedback from "@/components/Feedback";
import { BalanceChart, FlowChart } from "@/components/ForecastCharts";
import { useLanguage } from "@/components/Language";
import SafeToSpend from "@/components/SafeToSpend";
import { Explanation, Loading, NotADecision, PageHeader, QueryView, Section } from "@/components/ui";
import { fetchForecast, trackEvent } from "@/lib/api";
import type { DayForecast, ForecastResponse, ForecastWindow } from "@/lib/api-types";
import { forecastAssumptions, forecastOutlook } from "@/lib/explain";
import { formatBDT, formatDayMonth, formatNumber } from "@/lib/i18n";
import { forecastFeatureName } from "@/lib/labels";
import { useQuery } from "@/lib/use-query";

const WINDOWS: readonly ForecastWindow[] = ["latest", "month_end"];
const HEAVIEST_SHOWN = 3;

function ForecastScreen() {
  const { lang, tr } = useLanguage();
  const router = useRouter();
  const window: ForecastWindow = useSearchParams().get("window") === "month_end" ? "month_end" : "latest";
  const forecast = useQuery(window, () => fetchForecast({ window }));

  useEffect(() => {
    void trackEvent("forecast_viewed", { feature: "forecast" });
  }, []);

  return (
    <>
      <PageHeader title={tr("forecast.title")} subtitle={tr("forecast.subtitle")} />
      <div role="group" aria-label={tr("forecast.window")} className="mb-6 flex flex-wrap gap-2">
        {WINDOWS.map((option) => (
          <button
            key={option}
            type="button"
            className="btn"
            aria-pressed={window === option}
            onClick={() => router.replace(option === "latest" ? "/forecast" : `/forecast?window=${option}`, { scroll: false })}
          >
            {tr(`forecast.window.${option}`)}
          </button>
        ))}
      </div>
      <QueryView query={forecast}>
        {(data) => (
          <>
            {window === "month_end" && data.generated_from && (
              <p className="mb-6 text-sm text-muted">
                {tr("forecast.monthEndNote", { date: formatDayMonth(data.generated_from, lang) })}
              </p>
            )}
            <Forecast data={data} />
          </>
        )}
      </QueryView>
      <NotADecision />
    </>
  );
}

function Forecast({ data }: { data: ForecastResponse }) {
  const { lang, tr } = useLanguage();
  const { days, range, metrics, drivers } = data;
  return (
    <>
      <div className="pb-7">
        <SafeToSpend forecast={data} detailed />
      </div>

      <section className="space-y-8 border-t border-rule py-7">
        <div>
          <BalanceChart days={days} bufferBdt={data.safety_buffer_bdt} />
          {range && (
            <p className="mt-3 text-sm text-muted">
              {tr("forecast.rangeNote", {
                measured: formatNumber(range.measured_coverage_pct, lang),
                target: formatNumber(range.target_coverage_pct, lang),
              })}
            </p>
          )}
        </div>
        <FlowChart days={days} />
      </section>

      <Section title={tr("forecast.tightTitle")}>
        <TightDays days={days} />
        {data.month_end_lift_pct > 0 && (
          <p className="mt-4 text-sm text-muted">
            {tr("forecast.monthEndLift", { percent: formatNumber(data.month_end_lift_pct, lang) })}
          </p>
        )}
      </Section>

      <Section title={tr("forecast.table")}>
        <DayTable days={days} />
      </Section>

      {drivers.length > 0 && (
        <Section title={tr("forecast.drivers")} note={tr("forecast.driversNote")}>
          <ul className="space-y-2">
            {drivers.map((driver) => (
              <li key={driver.feature} className="flex flex-wrap justify-between gap-x-4">
                <span>{forecastFeatureName(driver.feature, lang)}</span>
                <span className="tabular text-muted">
                  {tr(driver.direction === "increases" ? "forecast.raises" : "forecast.lowers", {
                    amount: formatBDT(Math.abs(driver.impact_bdt), lang),
                  })}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {metrics && (
        <Section title={tr("forecast.accuracy")}>
          <p>
            {tr("forecast.accuracyBody", {
              model: formatBDT(metrics.mae_bdt, lang),
              baseline: formatBDT(metrics.baseline_mae_bdt, lang),
            })}
          </p>
        </Section>
      )}

      <Explanation reason={[forecastOutlook(data, lang)]} assumption={forecastAssumptions(data, lang)} />
      <Link href="/plan" className="btn mb-6">
        {tr("forecast.next")}
      </Link>
      <Feedback feature="forecast" />
    </>
  );
}

/** Days that may break the buffer; when there are none, the days that will cost the most. */
function TightDays({ days }: { days: DayForecast[] }) {
  const { lang, tr } = useLanguage();
  const tight = days.filter((day) => day.is_pressure_day);
  if (tight.length > 0) {
    return (
      <ul className="divide-y divide-rule">
        {tight.map((day) => (
          <li key={day.date} className="border-l-4 border-l-alert py-2.5 pl-3">
            <strong>{formatDayMonth(day.date, lang)}</strong>
            <span className="block text-sm">{tr(`forecast.tight.${day.pressure_reason ?? "below_buffer"}`)}</span>
          </li>
        ))}
      </ul>
    );
  }
  const heaviest = [...days]
    .sort((a, b) => b.predicted_outflow_bdt - a.predicted_outflow_bdt)
    .slice(0, HEAVIEST_SHOWN);
  return (
    <>
      <p>{tr("forecast.noTight")}</p>
      <ul className="mt-3 space-y-1.5">
        {heaviest.map((day) => (
          <li key={day.date} className="tabular flex justify-between gap-4">
            <span>{formatDayMonth(day.date, lang)}</span>
            {formatBDT(day.predicted_outflow_bdt, lang)}
          </li>
        ))}
      </ul>
    </>
  );
}

function DayTable({ days }: { days: DayForecast[] }) {
  const { lang, tr } = useLanguage();
  const cell = "py-2 pl-4 text-right whitespace-nowrap";
  return (
    <div tabIndex={0} role="group" aria-label={tr("forecast.table")} className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-muted">
          <tr className="border-b border-ink">
            <th scope="col" className="py-2 text-left font-semibold">
              {tr("forecast.day")}
            </th>
            {(["forecast.in", "forecast.out", "forecast.fee", "forecast.net", "forecast.balance", "forecast.rangeBand"] as const).map(
              (key) => (
                <th key={key} scope="col" className={`${cell} font-semibold`}>
                  {tr(key)}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date} className="border-b border-rule">
              <th scope="row" className="py-2 text-left font-normal whitespace-nowrap">
                {formatDayMonth(day.date, lang)}
                {day.is_pressure_day && <strong className="block text-xs text-alert">{tr("forecast.tightDay")}</strong>}
              </th>
              <td className={cell}>{formatBDT(day.predicted_inflow_bdt, lang)}</td>
              <td className={cell}>{formatBDT(day.predicted_outflow_bdt, lang)}</td>
              <td className={cell}>{formatBDT(day.predicted_fee_bdt, lang)}</td>
              <td className={cell}>{formatBDT(day.predicted_net_bdt, lang)}</td>
              <td className={`${cell} font-semibold`}>
                {day.predicted_balance_bdt === null ? "—" : formatBDT(day.predicted_balance_bdt, lang)}
              </td>
              <td className={`${cell} text-muted`}>
                {day.balance_low_bdt === null || day.balance_high_bdt === null
                  ? "—"
                  : `${formatBDT(day.balance_low_bdt, lang)} – ${formatBDT(day.balance_high_bdt, lang)}`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ForecastPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ForecastScreen />
    </Suspense>
  );
}
