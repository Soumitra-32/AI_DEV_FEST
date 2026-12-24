"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DayForecast } from "@/lib/api-types";
import { formatBDT, formatCompactBDT, formatDayMonth, formatDigits } from "@/lib/i18n";
import { useLanguage } from "./Language";

/** Recharts draws SVG attributes, so the tokens are read as CSS variables. */
const COLOR = {
  accent: "var(--color-accent)",
  alert: "var(--color-alert)",
  rule: "var(--color-rule)",
  muted: "var(--color-muted)",
  white: "var(--color-white)",
};
const AXIS = { tickLine: false, axisLine: false, tick: { fill: COLOR.muted, fontSize: 13 } } as const;
const MARGIN = { top: 12, right: 8, bottom: 0, left: 0 };
const Y_AXIS_WIDTH = 68;

function Key({ kind, color, label }: { kind: "line" | "dashed" | "band" | "bar"; color: string; label: string }) {
  const shape = {
    line: "w-5 border-t-2",
    dashed: "w-5 border-t-2 border-dashed",
    band: "h-3 w-5 bg-current opacity-20",
    bar: "size-3 rounded-xs bg-current",
  }[kind];
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={shape} style={{ color }} />
      {label}
    </li>
  );
}

function TooltipCard({ title, rows }: { title: string; rows: [label: string, value: string][] }) {
  return (
    <div className="rounded-ledger border border-rule bg-white px-3 py-2 text-sm">
      <p className="font-semibold">{title}</p>
      {rows.map(([label, value]) => (
        <p key={label} className="tabular flex justify-between gap-4">
          <span className="text-muted">{label}</span>
          {value}
        </p>
      ))}
    </div>
  );
}

export function BalanceChart({ days, bufferBdt }: { days: DayForecast[]; bufferBdt: number | null }) {
  const { lang, tr } = useLanguage();
  const points = days.map((day) => ({
    date: day.date,
    balance: day.predicted_balance_bdt,
    range:
      day.balance_low_bdt !== null && day.balance_high_bdt !== null
        ? [day.balance_low_bdt, day.balance_high_bdt]
        : null,
  }));
  const hasRange = points.some((point) => point.range !== null);
  const dayTick = (iso: string) => formatDigits(String(Number(iso.slice(8, 10))), lang);

  return (
    <figure>
      <figcaption className="font-semibold">{tr("forecast.balanceChart")}</figcaption>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <Key kind="line" color={COLOR.accent} label={tr("forecast.balanceLine")} />
        {hasRange && <Key kind="band" color={COLOR.accent} label={tr("forecast.rangeBand")} />}
        {bufferBdt !== null && (
          <Key kind="dashed" color={COLOR.muted} label={tr("forecast.bufferLine", { amount: formatBDT(bufferBdt, lang) })} />
        )}
      </ul>
      <div className="mt-3 h-64" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={MARGIN} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke={COLOR.rule} strokeOpacity={0.6} />
            <XAxis dataKey="date" tickFormatter={dayTick} {...AXIS} />
            <YAxis
              width={Y_AXIS_WIDTH}
              domain={[(low: number) => Math.min(0, low), "auto"]}
              tickFormatter={(value: number) => formatCompactBDT(value, lang)}
              {...AXIS}
            />
            <Tooltip
              cursor={{ stroke: COLOR.muted }}
              content={({ active, label }) => {
                const point = active ? points.find((item) => item.date === label) : undefined;
                if (!point) return null;
                const rows: [string, string][] = [];
                if (point.balance !== null) rows.push([tr("forecast.balanceLine"), formatBDT(point.balance, lang)]);
                const [low, high] = point.range ?? [];
                if (low !== undefined && high !== undefined) {
                  rows.push([tr("forecast.rangeBand"), `${formatBDT(low, lang)} – ${formatBDT(high, lang)}`]);
                }
                return <TooltipCard title={formatDayMonth(point.date, lang)} rows={rows} />;
              }}
            />
            {hasRange && (
              <Area dataKey="range" fill={COLOR.accent} fillOpacity={0.12} stroke="none" isAnimationActive={false} />
            )}
            {bufferBdt !== null && (
              <ReferenceLine y={bufferBdt} stroke={COLOR.muted} strokeWidth={1.5} strokeDasharray="6 4" />
            )}
            <Line
              dataKey="balance"
              stroke={COLOR.accent}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5, stroke: COLOR.white, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}

/** Daily money in and out. Kept apart from the balance: the two differ in size by a factor of fifty. */
export function FlowChart({ days }: { days: DayForecast[] }) {
  const { lang, tr } = useLanguage();
  const dayTick = (iso: string) => formatDigits(String(Number(iso.slice(8, 10))), lang);
  return (
    <figure>
      <figcaption className="font-semibold">{tr("forecast.flowChart")}</figcaption>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <Key kind="bar" color={COLOR.accent} label={tr("forecast.in")} />
        <Key kind="bar" color={COLOR.alert} label={tr("forecast.out")} />
      </ul>
      <div className="mt-3 h-52" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={days} margin={MARGIN} barGap={2} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke={COLOR.rule} strokeOpacity={0.6} />
            <XAxis dataKey="date" tickFormatter={dayTick} {...AXIS} />
            <YAxis
              width={Y_AXIS_WIDTH}
              tickFormatter={(value: number) => formatCompactBDT(value, lang)}
              {...AXIS}
            />
            <Tooltip
              cursor={{ fill: "var(--color-block)" }}
              content={({ active, label }) => {
                const day = active ? days.find((item) => item.date === label) : undefined;
                if (!day) return null;
                return (
                  <TooltipCard
                    title={formatDayMonth(day.date, lang)}
                    rows={[
                      [tr("forecast.in"), formatBDT(day.predicted_inflow_bdt, lang)],
                      [tr("forecast.out"), formatBDT(day.predicted_outflow_bdt, lang)],
                      [tr("forecast.fee"), formatBDT(day.predicted_fee_bdt, lang)],
                      [tr("forecast.net"), formatBDT(day.predicted_net_bdt, lang)],
                    ]}
                  />
                );
              }}
            />
            <Bar dataKey="predicted_inflow_bdt" fill={COLOR.accent} maxBarSize={20} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="predicted_outflow_bdt" fill={COLOR.alert} maxBarSize={20} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
