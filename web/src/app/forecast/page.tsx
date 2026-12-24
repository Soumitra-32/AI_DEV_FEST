"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import DayPicker from "@/components/DayPicker";
import BalanceChart from "@/components/BalanceChart";
import { useLanguage } from "@/components/Language";
import PageEnd from "@/components/PageEnd";
import { Card, Explanation, FactRow, Facts, Fold, Kpi, Kpis, Loading, PageHeader, QueryView } from "@/components/ui";
import { fetchForecast, trackEvent } from "@/lib/api";
import type { DayForecast, ForecastResponse, ForecastWindow } from "@/lib/api-types";
import { forecastAssumptions, forecastOutlook } from "@/lib/explain";
import { formatBDT, formatDayMonth, formatNumber } from "@/lib/i18n";
import { forecastFeatureName } from "@/lib/labels";
import { useQuery } from "@/lib/use-query";

const WINDOWS: readonly ForecastWindow[] = ["latest", "month_end"];

function ForecastScreen() {
  const { lang, tr } = useLanguage();
  const router = useRouter();
  const window: ForecastWindow = useSearchParams().get("window") === "month_end" ? "month_end" : "latest";
  const forecast = useQuery(window, () => fetchForecast({ window }));
  const from = forecast.data?.generated_from;

  useEffect(() => {
    void trackEvent("forecast_viewed", { feature: "forecast" });
  }, []);

  return (
    <>
      <PageHeader
        title={useHeadline(forecast.data)}
        note={
          window === "month_end" && from
            ? tr("forecast.monthEndNote", { date: formatDayMonth(from, lang) })
            : tr("forecast.subtitle")
        }
      >
        <div role="group" aria-label={tr("forecast.window")} className="tabs mt-2">
          {WINDOWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={window === option}
              onClick={() => router.replace(option === "latest" ? "/forecast" : `/forecast?window=${option}`, { scroll: false })}
            >
              {tr(`forecast.window.${option}`)}
            </button>
          ))}
        </div>
      </PageHeader>
      <QueryView
        query={forecast}
        loading={
          <div className="card">
            <Loading figure rows={6} />
          </div>
        }
      >
        {(data) => <Outlook data={data} />}
      </QueryView>
      <PageEnd feature={forecast.data ? "forecast" : undefined} />
    </>
  );
}

function useHeadline(data: ForecastResponse | null): string {
  const { lang, tr } = useLanguage();
  const lastDay = data?.days.at(-1)?.date;
  if (!data || !lastDay) return tr("forecast.title");
  const date = formatDayMonth(lastDay, lang);
  const tight = data.days.filter((day) => day.is_pressure_day).length;
  return tight === 0
    ? tr("forecast.titleClear", { date })
    : tr("forecast.titleTight", { date, count: formatNumber(tight, lang) });
}

function Outlook({ data }: { data: ForecastResponse }) {
  const { lang, tr } = useLanguage();
  const { days, range, metrics, drivers } = data;
  return (
    <div className="cards">
      {days.some((day) => day.predicted_balance_bdt !== null) && (
        <Card title={tr("forecast.balanceChart")}>
          <BalanceChart days={days} bufferBdt={data.safety_buffer_bdt} safe={data.safe_to_spend} />
          {range && (
            <p className="mt-3 text-sm text-muted">
              {tr("forecast.rangeNote", {
                measured: formatNumber(range.measured_coverage_pct, lang),
                target: formatNumber(range.target_coverage_pct, lang),
              })}
            </p>
          )}
        </Card>
      )}
      <Totals data={data} />
      <Card title={tr("forecast.table")} note={tr("forecast.pickHint")} link={{ href: "/plan", label: tr("forecast.next") }}>
        <DayPicker days={days} />
        {data.month_end_lift_pct > 0 && (
          <p className="mt-4 text-sm text-muted">
            {tr("forecast.monthEndLift", { percent: formatNumber(data.month_end_lift_pct, lang) })}
          </p>
        )}
      </Card>
      <Fold title={tr("forecast.asTable")}>
        <DayTable days={days} />
      </Fold>

      <div className="cards lg:grid-cols-[1.35fr_1fr]">
        {drivers.length > 0 && (
          <Card title={tr("forecast.drivers")} note={tr("forecast.driversNote")}>
            <Facts>
              {drivers.map((driver) => (
                <FactRow
                  key={driver.feature}
                  label={forecastFeatureName(driver.feature, lang)}
                  value={tr(driver.direction === "increases" ? "forecast.raises" : "forecast.lowers", {
                    amount: formatBDT(Math.abs(driver.impact_bdt), lang),
                  })}
                />
              ))}
            </Facts>
          </Card>
        )}
        {metrics && (
          <Card title={tr("forecast.accuracy")}>
            <p>
              {tr("forecast.accuracyBody", {
                model: formatBDT(metrics.mae_bdt, lang),
                baseline: formatBDT(metrics.baseline_mae_bdt, lang),
              })}
            </p>
          </Card>
        )}
      </div>
      <Explanation reason={[forecastOutlook(data, lang)]} assumption={forecastAssumptions(data, lang)} />
    </div>
  );
}

/** Safe to spend with the two figures it comes from, and what the period adds up to. */
function Totals({ data }: { data: ForecastResponse }) {
  const { lang, tr } = useLanguage();
  const { days, safe_to_spend: safe, range } = data;
  const money = (amount: number) => formatBDT(amount, lang);
  const total = (pick: (day: DayForecast) => number) => days.reduce((sum, day) => sum + pick(day), 0);
  const change = total((day) => day.predicted_net_bdt);
  return (
    <Kpis>
      {safe && (
        <>
          <Kpi label={tr("safe.title")} value={money(safe.amount_bdt)}>
            {tr("safe.lessBuffer", { buffer: money(safe.safety_buffer_bdt) })}
          </Kpi>
          <Kpi
            label={tr(safe.basis === "range" ? "safe.lowest" : "safe.lowestSingle", {
              date: formatDayMonth(safe.lowest_date, lang),
            })}
            value={money(safe.lowest_balance_bdt)}
          >
            {range && safe.basis === "range" && tr("safe.caution", { held: formatNumber(range.floor_held_pct, lang) })}
          </Kpi>
        </>
      )}
      <Kpi label={tr("forecast.change", { count: formatNumber(days.length, lang) })} value={money(change)}>
        {tr("forecast.changeParts", {
          inflow: money(total((day) => day.predicted_inflow_bdt)),
          outflow: money(total((day) => day.predicted_outflow_bdt)),
          fee: money(total((day) => day.predicted_fee_bdt)),
        })}
      </Kpi>
    </Kpis>
  );
}

const COLUMNS = [
  "forecast.in",
  "forecast.out",
  "forecast.fee",
  "forecast.net",
  "forecast.balance",
  "forecast.rangeBand",
] as const;

function DayTable({ days }: { days: DayForecast[] }) {
  const { lang, tr } = useLanguage();
  const money = (amount: number) => formatBDT(amount, lang);
  return (
    <div tabIndex={0} role="group" aria-label={tr("forecast.asTable")} className="overflow-x-auto">
      <table className="data-table pinned-table whitespace-nowrap">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 bg-card">
              {tr("forecast.day")}
            </th>
            {COLUMNS.map((key) => (
              <th key={key} scope="col">
                {tr(key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <th scope="row" className="sticky left-0 bg-card">
                {formatDayMonth(day.date, lang)}
                {day.is_pressure_day && <strong className="block text-xs text-warn">{tr("forecast.tightDay")}</strong>}
              </th>
              <td>{money(day.predicted_inflow_bdt)}</td>
              <td>{money(day.predicted_outflow_bdt)}</td>
              <td>{money(day.predicted_fee_bdt)}</td>
              <td>{money(day.predicted_net_bdt)}</td>
              <td className="font-semibold">{day.predicted_balance_bdt === null ? "—" : money(day.predicted_balance_bdt)}</td>
              <td className="text-muted">
                {day.balance_low_bdt === null || day.balance_high_bdt === null
                  ? "—"
                  : `${money(day.balance_low_bdt)} – ${money(day.balance_high_bdt)}`}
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
