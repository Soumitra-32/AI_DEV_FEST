"use client";

import { useState, type ReactNode } from "react";
import { useLanguage } from "@/components/Language";
import { Ledger, LedgerRow, PageHeader, QueryView, Section } from "@/components/ui";
import { fetchHealth, fetchMetrics } from "@/lib/api";
import type {
  CustomerImpactSummary,
  FairnessRow,
  FairnessSummary,
  GoalBacktest,
  MetricsResponse,
  ModelMetric,
  RangeMetrics,
} from "@/lib/api-types";
import { formatBDT, formatNumber, formatPercent, type MessageKey } from "@/lib/i18n";
import { bandName, fairnessMetricName, groupName } from "@/lib/labels";
import { useQuery } from "@/lib/use-query";

export default function MetricsPage() {
  const { lang, tr } = useLanguage();
  const metrics = useQuery("metrics", fetchMetrics);
  const health = useQuery("health", fetchHealth);
  return (
    <>
      <PageHeader title={tr("metrics.title")} subtitle={tr("metrics.subtitle")} />
      {health.data?.database.available && (
        <p className="mb-7 bg-block p-4 text-sm">
          {tr("metrics.synthetic", {
            users: formatNumber(health.data.database.users, lang),
            transactions: formatNumber(health.data.database.transactions, lang),
          })}
        </p>
      )}
      <QueryView query={metrics}>{(data) => <Results metrics={data} />}</QueryView>
    </>
  );
}

function Results({ metrics }: { metrics: MetricsResponse }) {
  const { tr } = useLanguage();
  const { fairness_summary: fairness, goal_backtest: goals, forecast_range: range, customer_impact: usage } = metrics;
  return (
    <>
      <Verdicts metrics={metrics} />
      <Section title={tr("metrics.forecast")} note={tr("metrics.forecastNote")}>
        <ComparisonTable
          rows={metrics.forecast.filter((row) => row.metric === "mae_bdt")}
          name={(row) => (row.flow ? tr(`metrics.flow.${row.flow}`) : row.metric)}
        />
      </Section>
      {range && (
        <Section title={tr("metrics.range")}>
          <RangeResult range={range} />
        </Section>
      )}
      {fairness && (
        <Section title={tr("metrics.fairness")}>
          <Fairness summary={fairness} rows={metrics.fairness} />
        </Section>
      )}
      {goals && (
        <Section title={tr("metrics.goals")}>
          <Goals goals={goals} />
        </Section>
      )}
      <Section title={tr("metrics.anomaly")} note={tr("metrics.anomalyNote")}>
        <ComparisonTable rows={metrics.anomaly} name={(row) => tr(ANOMALY_NAMES[row.metric] ?? "metrics.value")} />
      </Section>
      <Section title={tr("metrics.signal")}>
        <ComparisonTable
          rows={metrics.signal.filter((row) => row.metric === "auc")}
          name={() => tr("metrics.anomaly.auc")}
        />
      </Section>
      <Savings rows={metrics.impact} />
      <Section title={tr("metrics.usage")}>
        {usage?.has_data ? <Usage usage={usage} /> : <p>{tr("metrics.usageNone")}</p>}
      </Section>
    </>
  );
}

const ANOMALY_NAMES: Partial<Record<string, MessageKey>> = {
  precision: "metrics.anomaly.precision",
  recall: "metrics.anomaly.recall",
  f1: "metrics.anomaly.f1",
  auc: "metrics.anomaly.auc",
};

/** The three claims a reader should leave with, good and bad alike. */
function Verdicts({ metrics }: { metrics: MetricsResponse }) {
  const { lang, tr } = useLanguage();
  const spending = metrics.forecast.find((row) => row.metric === "mae_bdt" && row.flow === "outflow");
  const { fairness_summary: fairness, goal_backtest: goals } = metrics;
  const count = (value: number) => formatNumber(value, lang);

  return (
    <Section title={tr("metrics.verdicts")}>
      <ul className="space-y-3">
        {spending?.improvement_pct != null && (
          <Verdict met={spending.improvement_pct > 0}>
            {tr("metrics.verdict.forecast", { percent: count(spending.improvement_pct) })}
          </Verdict>
        )}
        {fairness && (
          <Verdict met={fairness.target_met}>
            {tr("metrics.verdict.fairness", {
              rows: count(fairness.rows),
              outside: count(fairness.rows_outside_target),
              target: count(fairness.target_gap_pct),
            })}
          </Verdict>
        )}
        {goals && (
          <Verdict met={beatsChance(goals)}>
            {tr("metrics.verdict.goals", {
              plans: count(goals.plans),
              recommended: count(goals.recommended),
              reached: count(goals.reached),
              missed: count(goals.reachable - goals.reached),
            })}
          </Verdict>
        )}
      </ul>
    </Section>
  );
}

function Verdict({ met, children }: { met: boolean; children: ReactNode }) {
  const { tr } = useLanguage();
  return (
    <li className={`border-l-4 pl-3 ${met ? "border-accent" : "border-alert"}`}>
      <strong className={`block text-sm ${met ? "text-accent" : "text-alert"}`}>
        {tr(met ? "metrics.met" : "metrics.missed")}
      </strong>
      {children}
    </li>
  );
}

const CELL = "py-2 pl-4 text-right whitespace-nowrap";
const HEAD = "text-sm font-semibold text-muted";

function ComparisonTable({ rows, name }: { rows: ModelMetric[]; name: (row: ModelMetric) => string }) {
  const { lang, tr } = useLanguage();
  const show = (metric: string, value: number | null) => {
    if (value === null) return "—";
    if (metric.endsWith("_bdt")) return formatBDT(value, lang);
    return metric === "auc" ? formatNumber(value, lang, 2) : formatPercent(value, lang);
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-ink">
            <th scope="col" className={`py-2 text-left ${HEAD}`}>
              {tr("metrics.measure")}
            </th>
            <th scope="col" className={`${CELL} ${HEAD}`}>
              {tr("metrics.model")}
            </th>
            <th scope="col" className={`${CELL} ${HEAD}`}>
              {tr("metrics.baseline")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.metric}/${row.flow}`} className="border-b border-rule">
              <th scope="row" className="py-2 text-left font-normal">
                {name(row)}
              </th>
              <td className={`${CELL} font-semibold`}>{show(row.metric, row.value)}</td>
              <td className={CELL}>{show(row.metric, row.baseline_value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RangeResult({ range }: { range: RangeMetrics }) {
  const { lang, tr } = useLanguage();
  const versus = (value: string, note: string) => (
    <>
      {value}
      <span className="block text-sm font-normal text-muted">{note}</span>
    </>
  );
  const percent = (value: number) => formatPercent(value, lang, 1);
  return (
    <>
      <Ledger>
        <LedgerRow
          label={tr("metrics.rangeCovered")}
          value={versus(percent(range.coverage_pct), tr("metrics.target", { value: percent(range.target_coverage_pct) }))}
        />
        <LedgerRow
          label={tr("metrics.rangeFloor")}
          value={versus(
            percent(range.floor_held_pct),
            tr("metrics.target", { value: percent(range.target_floor_held_pct) }),
          )}
        />
        <LedgerRow
          label={tr("metrics.rangeWidth")}
          value={versus(
            formatBDT(range.median_width_bdt, lang),
            tr("metrics.withoutModel", { value: formatBDT(range.simple_band_width_bdt, lang) }),
          )}
        />
      </Ledger>
      <p className="mt-3 text-sm text-muted">
        {tr("metrics.rangeBasis", {
          users: formatNumber(range.test_users, lang),
          windows: formatNumber(range.windows, lang),
        })}
      </p>
    </>
  );
}

function Fairness({ summary, rows }: { summary: FairnessSummary; rows: FairnessRow[] }) {
  const { lang, tr } = useLanguage();
  const [onlyOutside, setOnlyOutside] = useState(false);
  const isOutside = (row: FairnessRow) => Math.abs(row.relative_gap_pct) > summary.target_gap_pct;
  const shown = onlyOutside ? rows.filter(isOutside) : rows;

  return (
    <>
      <p>
        {tr("metrics.fairnessBody", {
          target: formatNumber(summary.target_gap_pct, lang),
          worst: formatNumber(summary.worst_gap_pct, lang),
          excluded: formatNumber(summary.excluded_groups, lang),
          min: formatNumber(summary.min_users_per_group ?? 0, lang),
        })}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={onlyOutside}
            onChange={(event) => setOnlyOutside(event.target.checked)}
          />
          {tr("metrics.onlyOutside")}
        </label>
        <p role="status" className="text-sm text-muted">
          {tr("metrics.showing", { shown: formatNumber(shown.length, lang), total: formatNumber(rows.length, lang) })}
        </p>
      </div>
      <div
        tabIndex={0}
        role="group"
        aria-label={tr("metrics.fairness")}
        className="mt-2 max-h-[32rem] overflow-auto border-y border-rule"
      >
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-ink">
              <th scope="col" className={`py-2 text-left ${HEAD}`}>
                {tr("metrics.group")}
              </th>
              <th scope="col" className={`py-2 pl-4 text-left ${HEAD}`}>
                {tr("metrics.measure")}
              </th>
              <th scope="col" className={`${CELL} ${HEAD}`}>
                {tr("metrics.value")}
              </th>
              <th scope="col" className={`${CELL} ${HEAD}`}>
                {tr("metrics.gap")}
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={`${row.dimension}/${row.group}/${row.metric}/${row.band}`} className="border-b border-rule">
                <th scope="row" className="py-2 text-left font-normal">
                  {groupName(row.dimension, row.group, lang)}
                </th>
                <td className="min-w-40 py-2 pl-4">
                  {fairnessMetricName(row.metric, lang)}
                  {row.band && `: ${bandName(row.band, lang)}`}
                </td>
                <td className={CELL}>
                  {row.metric.endsWith("_bdt") ? formatBDT(row.value, lang) : formatPercent(row.value, lang, 1)}
                </td>
                <td className={CELL}>
                  {formatPercent(row.relative_gap_pct, lang, 1)}
                  {isOutside(row) && <strong className="block text-xs text-alert">{tr("metrics.outside")}</strong>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** A planner that said yes at random would be right as often as goals are within reach. */
function beatsChance({ plans, reachable, recommended, reached }: GoalBacktest) {
  return reached * plans > reachable * recommended;
}

function Goals({ goals }: { goals: GoalBacktest }) {
  const { lang, tr } = useLanguage();
  const result = (recommended: number, reached: number) =>
    tr("metrics.goalsRow", { recommended: formatNumber(recommended, lang), reached: formatNumber(reached, lang) });
  return (
    <>
      <Ledger>
        <LedgerRow
          label={tr("metrics.goalsReachable")}
          value={tr("metrics.goalsReachableRow", {
            plans: formatNumber(goals.plans, lang),
            reachable: formatNumber(goals.reachable, lang),
          })}
        />
        <LedgerRow label={tr("metrics.goalsPlanner")} value={result(goals.recommended, goals.reached)} />
        <LedgerRow label={tr("metrics.goalsNaive")} value={result(goals.naive_recommended, goals.naive_reached)} />
      </Ledger>
      <p className="mt-4 text-sm text-muted">{tr("metrics.goalsBody")}</p>
    </>
  );
}

function Savings({ rows }: { rows: ModelMetric[] }) {
  const { lang, tr } = useLanguage();
  const amount = (metric: string) => rows.find((row) => row.metric === metric)?.value;
  const full = amount("avg_potential_fee_saving_bdt_per_month");
  const low = amount("avg_assumed_fee_saving_low_bdt_per_month");
  const high = amount("avg_assumed_fee_saving_high_bdt_per_month");
  if (full === undefined || low === undefined || high === undefined) return null;
  return (
    <Section title={tr("metrics.savings")}>
      <p>
        {tr("metrics.savingsBody", {
          full: formatBDT(full, lang),
          low: formatBDT(low, lang),
          high: formatBDT(high, lang),
        })}
      </p>
    </Section>
  );
}

function Usage({ usage }: { usage: CustomerImpactSummary }) {
  const { lang, tr } = useLanguage();
  const outOf = (count: number, total: number) =>
    tr("metrics.usage.outOf", { count: formatNumber(count, lang), total: formatNumber(total, lang) });
  return (
    <Ledger>
      <LedgerRow label={tr("metrics.usage.helpful")} value={outOf(usage.helpful_responses, usage.total_feedback)} />
      <LedgerRow
        label={tr("metrics.usage.understood")}
        value={outOf(usage.understood_count, usage.understanding_responses)}
      />
      <LedgerRow
        label={tr("metrics.usage.accepted")}
        value={outOf(usage.recommendations_accepted, usage.recommendations_shown)}
      />
      <LedgerRow label={tr("metrics.usage.completed")} value={formatNumber(usage.actions_completed, lang)} />
      <LedgerRow label={tr("metrics.usage.plans")} value={formatNumber(usage.savings_plans_created, lang)} />
      <LedgerRow label={tr("metrics.usage.forecasts")} value={formatNumber(usage.forecast_views, lang)} />
    </Ledger>
  );
}
