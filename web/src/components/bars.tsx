"use client";

import type { CSSProperties } from "react";

/** The colour belongs to the thing, not to its place in the list, so it is the same on every screen. */
const HUES: Partial<Record<string, string>> = {
  cash_out: "var(--color-hue-2)",
  food: "var(--color-hue-5)",
  transport: "var(--color-hue-1)",
  family_transfer: "var(--color-hue-4)",
  mobile_topup: "var(--color-hue-6)",
  utilities: "var(--color-hue-3)",
  fees: "var(--color-ink)",
  left: "color-mix(in srgb, var(--color-accent) 40%, var(--color-card))",

  free: "var(--color-accent)",
  buffer: "var(--color-hue-5)",
  usual: "var(--color-hue-rest)",

  fee_burden: "var(--color-hue-5)",
  cash_dependency: "var(--color-hue-2)",
  income_regularity: "var(--color-hue-1)",
  balance_cushion: "var(--color-hue-4)",
  shortfall_freedom: "var(--color-hue-3)",
};

const hue = (key: string) => HUES[key] ?? "var(--color-hue-rest)";
const partStyle = (key: string): CSSProperties & { "--part": string } => ({ "--part": hue(key) });

export function Swatch({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="mr-2 inline-block size-2.5 rounded-[2px]"
      style={{ background: hue(name) }}
    />
  );
}

export interface BarPart {
  key: string;
  label: string;
  value: string;
  /** Its share of the bar. */
  size: number;
  /** How much of the part is filled, from 0 to 1. */
  filled?: number;
}

/** One bar cut into parts, with each part named below it. The names carry the meaning, the bar the proportion. */
export function PartsBar({ label, parts }: { label: string; parts: BarPart[] }) {
  return (
    <div>
      <div aria-hidden="true" className="bars flex h-9 gap-[3px]">
        {parts.map(({ key, size, filled = 1 }) => (
          <span key={key} className="part" style={{ ...partStyle(key), flex: `${size} 1 0` }}>
            <span style={{ width: `${filled * 100}%` }} />
          </span>
        ))}
      </div>
      <ul aria-label={label} className="mt-3 grid gap-x-8 gap-y-1.5 sm:flex sm:flex-wrap sm:gap-y-3">
        {parts.map((part) => (
          <li key={part.key} className="flex justify-between gap-4 sm:block">
            <span className="font-medium">
              <Swatch name={part.key} />
              {part.label}
            </span>{" "}
            <span className="block text-muted sm:text-sm">{part.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface ScaleBand {
  key: string;
  label: string;
  /** Its share of the line. */
  size: number;
}

/** A line cut into named bands, the current one tinted. `at` (0 to 100) puts a mark on the exact spot. */
export function BandScale({ bands, current, at }: { bands: ScaleBand[]; current: string; at?: number }) {
  return (
    <div className="relative pt-2">
      <ol className="flex gap-[3px]">
        {bands.map((band) => (
          <li
            key={band.key}
            aria-current={band.key === current ? "step" : undefined}
            className="min-w-0 text-center text-xs text-muted aria-[current=step]:font-semibold aria-[current=step]:text-ink"
            style={{ flex: `${band.size} 1 0` }}
          >
            <span
              aria-hidden="true"
              className={`mb-2.5 block h-2.5 rounded-[3px] ${band.key === current ? "bg-accent/40" : "bg-rule"}`}
            />
            {band.label}
          </li>
        ))}
      </ol>
      {at !== undefined && (
        <span
          aria-hidden="true"
          className="absolute top-0 h-6.5 w-[3px] -translate-x-1/2 rounded-full bg-ink"
          style={{ left: `${at}%` }}
        />
      )}
    </div>
  );
}

/** Two or more amounts drawn to the same scale, so the longer one is plainly longer. */
export function CompareBars({ rows }: { rows: { label: string; value: string; amount: number; tone: "accent" | "rest" }[] }) {
  const longest = Math.max(1, ...rows.map((row) => row.amount));
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex items-baseline justify-between gap-4">
            {row.label}
            <strong className="font-semibold">{row.value}</strong>
          </div>
          <div aria-hidden="true" className="bars mt-1 h-3.5">
            <div
              className={`h-full min-w-[3px] rounded-[4px] ${row.tone === "accent" ? "bg-accent" : "bg-hue-rest"}`}
              style={{ width: `${(Math.max(0, row.amount) / longest) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
