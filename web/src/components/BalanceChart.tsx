"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DayForecast, SafeToSpend } from "@/lib/api-types";
import { balanceScale } from "@/lib/balance-line";
import { formatBDT, formatCompactBDT, formatDayMonth, formatDigits } from "@/lib/i18n";
import { useLanguage } from "./Language";

/** Recharts draws SVG attributes, so the tokens are read as CSS variables. */
const COLOR = {
  accent: "var(--color-accent)",
  tight: "var(--color-warn)",
  rule: "var(--color-rule)",
  muted: "var(--color-muted)",
  ink: "var(--color-ink)",
  card: "var(--color-card)",
};
const AXIS = { tickLine: false, axisLine: false, tick: { fill: COLOR.muted, fontSize: 13 } } as const;
const MARGIN = { top: 12, right: 8, bottom: 0, left: 0 };
/** "৳৬৫ হাজার" needs more room than "৳65K". */
const Y_AXIS_WIDTH = { bn: 88, en: 52 } as const;

function Key({ kind, color, label }: { kind: "line" | "dashed" | "band" | "dot"; color: string; label: string }) {
  const shape = {
    line: "w-5 border-t-3",
    dashed: "w-5 border-t-2 border-dashed",
    band: "h-3 w-5 bg-current opacity-20",
    dot: "size-2.5 rounded-full bg-current",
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
    <div className="rounded-control border border-edge bg-card px-3 py-2 text-sm">
      <p className="font-semibold">{title}</p>
      {rows.map(([label, value]) => (
        <p key={label} className="flex justify-between gap-4">
          <span className="text-muted">{label}</span>
          {value}
        </p>
      ))}
    </div>
  );
}

/** The card around it carries the title, so the figure itself has no caption. */
export default function BalanceChart({
  days,
  bufferBdt,
  safe,
}: {
  days: DayForecast[];
  bufferBdt: number | null;
  safe: SafeToSpend | null;
}) {
  const { lang, tr } = useLanguage();
  const scale = balanceScale(days, bufferBdt, safe?.lowest_balance_bdt ?? null);
  if (!scale) return null;
  const points = days.map((day) => ({
    date: day.date,
    balance: day.predicted_balance_bdt,
    range:
      day.balance_low_bdt !== null && day.balance_high_bdt !== null
        ? [day.balance_low_bdt, day.balance_high_bdt]
        : null,
  }));
  const hasRange = points.some((point) => point.range !== null);
  const tight = days.filter((day) => day.is_pressure_day);
  const dayTick = (iso: string) => formatDigits(String(Number(iso.slice(8, 10))), lang);

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <Key kind="line" color={COLOR.accent} label={tr("forecast.balanceLine")} />
        {hasRange && <Key kind="band" color={COLOR.accent} label={tr("forecast.rangeBand")} />}
        {safe && (
          <Key
            kind="dot"
            color={COLOR.ink}
            label={`${tr(safe.basis === "range" ? "safe.lowest" : "safe.lowestSingle", {
              date: formatDayMonth(safe.lowest_date, lang),
            })}: ${formatBDT(safe.lowest_balance_bdt, lang)}`}
          />
        )}
        {tight.length > 0 && <Key kind="dot" color={COLOR.tight} label={tr("forecast.tightDay")} />}
        {bufferBdt !== null && scale.showsBuffer && (
          <Key kind="dashed" color={COLOR.muted} label={tr("forecast.bufferLine", { amount: formatBDT(bufferBdt, lang) })} />
        )}
      </ul>
      <div className="mt-3 h-64 md:h-72" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={MARGIN} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke={COLOR.rule} />
            <XAxis dataKey="date" tickFormatter={dayTick} {...AXIS} />
            <YAxis
              width={Y_AXIS_WIDTH[lang]}
              domain={[scale.from, scale.to]}
              ticks={scale.ticks}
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
              <Area dataKey="range" fill={COLOR.accent} fillOpacity={0.16} stroke="none" isAnimationActive={false} />
            )}
            {bufferBdt !== null && scale.showsBuffer && (
              <ReferenceLine y={bufferBdt} stroke={COLOR.muted} strokeWidth={1.5} strokeDasharray="6 4" />
            )}
            <Line
              dataKey="balance"
              stroke={COLOR.accent}
              strokeWidth={3}
              dot={false}
              activeDot={{ r: 5, stroke: COLOR.card, strokeWidth: 2 }}
              isAnimationActive={false}
            />
            {tight.map(
              (day) =>
                day.predicted_balance_bdt !== null && (
                  <ReferenceDot
                    key={day.date}
                    x={day.date}
                    y={day.predicted_balance_bdt}
                    r={5}
                    fill={COLOR.tight}
                    stroke={COLOR.card}
                    strokeWidth={2}
                  />
                ),
            )}
            {safe && (
              <ReferenceDot
                x={safe.lowest_date}
                y={safe.lowest_balance_bdt}
                r={5}
                fill={COLOR.ink}
                stroke={COLOR.card}
                strokeWidth={2}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {scale.from > 0 && (
        <p className="mt-1 text-xs text-muted">
          {tr("forecast.scaleNote", { from: formatBDT(scale.from, lang) })}
        </p>
      )}
    </div>
  );
}
