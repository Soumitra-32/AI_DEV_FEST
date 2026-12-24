"use client";

import { useState, type ReactNode } from "react";
import Icon from "@/components/icons";
import { useLanguage } from "@/components/Language";
import { Card, FactRow, Facts, Loading, PageHeader, QueryView } from "@/components/ui";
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
      <PageHeader title={tr("metrics.title")} note={tr("metrics.subtitle")}>
      {health.data?.database.available && (
        <p className="mt-2 max-w-3xl text-sm text-muted">
          {tr("metrics.synthetic", {
            users: formatNumber(health.data.database.users, lang),
            transactions: formatNumber(health.data.database.transactions, lang),
          })}
        </p>
      )}
      </PageHeader>
      <QueryView
        query={metrics}
        loading={
          <div className="card">
            <Loading figure rows={6} />
          </div>
        }
      >
        {(data) => <Results metrics={data} />}
      </QueryView>
    </>
  );
}

function Results({ metrics }: { metrics: MetricsResponse }) {
  const { tr } = useLanguage();
  const { fairness_summary: fairness, goal_backtest: goals, forecast_range: range, customer_impact: usage } = metrics;
  return (
    <div className="cards lg:grid-cols-2">
      <Verdicts metrics={metrics} />
      <Card title={tr("metrics.forecast")} note={tr("metrics.forecastNote")}>
        <ComparisonTable
          rows={metrics.forecast.filter((row) => row.metric === "mae_bdt")}
          name={(row) => (row.flow ? tr(`metrics.flow.${row.flow}`) : row.metric)}
        />
      </Card>
      {range && (
        <Card title={tr("metrics.range")}>
          <RangeResult range={range} />
        </Card>
      )}
      {fairness && (
        <Card title={tr("metrics.fairness")} className="lg:col-span-2">
          <Fairness summary={fairness} rows={metrics.fairness} />
        </Card>
      )}
      {goals && (
        <Card title={tr("metrics.goals")}>
          <Goals goals={goals} />
        </Card>
      )}
      <Card title={tr("metrics.anomaly")} note={tr("metrics.anomalyNote")}>
        <ComparisonTable rows={metrics.anomaly} name={(row) => tr(ANOMALY_NAMES[row.metric] ?? "metrics.value")} />
      </Card>
      <Card title={tr("metrics.signal")}>
        <ComparisonTable
          rows={metrics.signal.filter((row) => row.metric === "auc")}
          name={() => tr("metrics.anomaly.auc")}
        />
      </Card>
      <Savings rows={metrics.impact} />
      <Card title={tr("metrics.usage")} className="lg:col-span-2">
        {usage?.has_data ? <Usage usage={usage} /> : <p>{tr("metrics.usageNone")}</p>}
      </Card>
    </div>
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
    <ul aria-label={tr("metrics.verdicts")} className="cards md:grid-cols-3 lg:col-span-2">
        {spending?.improvement_pct != null && (
          <Verdict met={spending.improvement_pct > 0} figure={formatPercent(-spending.improvement_pct, lang)}>
            {tr("metrics.verdict.forecast", { percent: count(spending.improvement_pct) })}
          </Verdict>
        )}
        {fairness && (
          <Verdict
            met={fairness.target_met}
            figure={`${count(fairness.rows_outside_target)} / ${count(fairness.rows)}`}
          >
            {tr("metrics.verdict.fairness", {
              rows: count(fairness.rows),
              outside: count(fairness.rows_outside_target),
              target: count(fairness.target_gap_pct),
            })}
          </Verdict>
        )}
        {goals && (
          <Verdict met={beatsChance(goals)} figure={`${count(goals.reached)} / ${count(goals.recommended)}`}>
            {tr("metrics.verdict.goals", {
              plans: count(goals.plans),
              recommended: count(goals.recommended),
              reached: count(goals.reached),
              missed: count(goals.reachable - goals.reached),
            })}
          </Verdict>
        )}
    </ul>
  );
}

/** `figure` is the number to remember; the sentence under it says what it counts. */
function Verdict({ met, figure, children }: { met: boolean; figure: string; children: ReactNode }) {
  const { tr } = useLanguage();
  return (
    <li className="card text-sm text-muted">
      <strong className={`flex items-center gap-1.5 font-semibold ${met ? "text-accent" : "text-alert"}`}>
        <Icon name={met ? "check" : "alert"} size={18} />
        {tr(met ? "metrics.met" : "metrics.missed")}
      </strong>
      <span className="my-1 block text-4xl font-semibold tracking-tight text-ink">{figure}</span>
      {children}
    </li>
  );
}

function ComparisonTable({ rows, name }: { rows: ModelMetric[]; name: (row: ModelMetric) => string }) {
  const { lang, tr } = useLanguage();
  const show = (metric: string, value: number | null) => {
    if (value === null) return "—";
    if (metric.endsWith("_bdt")) return formatBDT(value, lang);
    return metric === "auc" ? formatNumber(value, lang, 2) : formatPercent(value, lang);
  };
  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">
              {tr("metrics.measure")}
            </th>
            <th scope="col">
              {tr("metrics.model")}
            </th>
            <th scope="col">
              {tr("metrics.baseline")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.metric}/${row.flow}`}>
              <th scope="row">{name(row)}</th>
              <td className="font-semibold">{show(row.metric, row.value)}</td>
              <td>{show(row.metric, row.baseline_value)}</td>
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
      <Facts>
        <FactRow
          label={tr("metrics.rangeCovered")}
          value={versus(percent(range.coverage_pct), tr("metrics.target", { value: percent(range.target_coverage_pct) }))}
        />
        <FactRow
          label={tr("metrics.rangeFloor")}
          value={versus(
            percent(range.floor_held_pct),
            tr("metrics.target", { value: percent(range.target_floor_held_pct) }),
          )}
        />
        <FactRow
          label={tr("metrics.rangeWidth")}
          value={versus(
            formatBDT(range.median_width_bdt, lang),
            tr("metrics.withoutModel", { value: formatBDT(range.simple_band_width_bdt, lang) }),
          )}
        />
      </Facts>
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
          users: formatNumber(summary.users ?? 0, lang),
          outside: formatNumber(summary.rows_outside_target, lang),
          real: formatNumber(summary.rows_beyond_chance, lang),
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
        className="mt-2 max-h-[32rem] overflow-auto border-b border-rule"
      >
        <table className="data-table pinned-table">
          <thead className="sticky top-0 bg-card">
            <tr>
              <th scope="col">{tr("metrics.group")}</th>
              <th scope="col" className="words">
                {tr("metrics.measure")}
              </th>
              <th scope="col">{tr("metrics.value")}</th>
              <th scope="col">{tr("metrics.gap")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={`${row.dimension}/${row.group}/${row.metric}/${row.band}`}>
                <th scope="row">{groupName(row.dimension, row.group, lang)}</th>
                <td className="words min-w-28 sm:min-w-40">
                  {fairnessMetricName(row.metric, lang)}
                  {row.band && `: ${bandName(row.band, lang)}`}
                </td>
                <td className="whitespace-nowrap">
                  {formatPercent(row.value, lang, 1)}
                  {row.error_bdt !== null && (
                    <span className="block text-xs text-muted">{formatBDT(row.error_bdt, lang)}</span>
                  )}
                </td>
                <td className="whitespace-nowrap">
                  {formatPercent(row.relative_gap_pct, lang, 1)}
                  {isOutside(row) && (
                    <strong className={`block text-xs ${row.beyond_chance ? "text-alert" : "text-muted"}`}>
                      {tr(row.beyond_chance ? "metrics.outside" : "metrics.outsideByLuck")}
                    </strong>
                  )}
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
      <Facts>
        <FactRow
          label={tr("metrics.goalsReachable")}
          value={tr("metrics.goalsReachableRow", {
            plans: formatNumber(goals.plans, lang),
            reachable: formatNumber(goals.reachable, lang),
          })}
        />
        <FactRow label={tr("metrics.goalsPlanner")} value={result(goals.recommended, goals.reached)} />
        <FactRow label={tr("metrics.goalsNaive")} value={result(goals.naive_recommended, goals.naive_reached)} />
      </Facts>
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
    <Card title={tr("metrics.savings")}>
      <p>
        {tr("metrics.savingsBody", {
          full: formatBDT(full, lang),
          low: formatBDT(low, lang),
          high: formatBDT(high, lang),
        })}
      </p>
    </Card>
  );
}

function Usage({ usage }: { usage: CustomerImpactSummary }) {
  const { lang, tr } = useLanguage();
  const outOf = (count: number, total: number) =>
    tr("metrics.usage.outOf", { count: formatNumber(count, lang), total: formatNumber(total, lang) });
  return (
    <Facts>
      <FactRow label={tr("metrics.usage.helpful")} value={outOf(usage.helpful_responses, usage.total_feedback)} />
      <FactRow
        label={tr("metrics.usage.understood")}
        value={outOf(usage.understood_count, usage.understanding_responses)}
      />
      <FactRow
        label={tr("metrics.usage.accepted")}
        value={outOf(usage.recommendations_accepted, usage.recommendations_shown)}
      />
      <FactRow label={tr("metrics.usage.completed")} value={formatNumber(usage.actions_completed, lang)} />
      <FactRow label={tr("metrics.usage.plans")} value={formatNumber(usage.savings_plans_created, lang)} />
      <FactRow label={tr("metrics.usage.forecasts")} value={formatNumber(usage.forecast_views, lang)} />
    </Facts>
  );
}
