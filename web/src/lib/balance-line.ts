import type { DayForecast } from "./api-types";

export interface Point {
  x: number;
  y: number;
}

export interface BalanceLine {
  line: string;
  /** Closed outline of the likely range, when every day has one. */
  band: string | null;
  /** Where the asked-for day sits: on the lower edge of the range, or on the line without one. */
  marker: Point | null;
}

/** Room above and below the drawing, as a share of its height. */
const PADDING = 8;

/**
 * SVG paths for the expected balance, on a 100 by 100 grid.
 *
 * The scale fits the figures instead of starting at zero, because the shape is
 * what this small line is for; the amounts are written beside it.
 */
export function balanceLine(days: readonly DayForecast[], markedDate: string | null): BalanceLine | null {
  const expected = days.map((day) => day.predicted_balance_bdt).filter((value) => value !== null);
  if (days.length < 2 || expected.length !== days.length) return null;

  const lows = days.map((day) => day.balance_low_bdt).filter((value) => value !== null);
  const highs = days.map((day) => day.balance_high_bdt).filter((value) => value !== null);
  const hasBand = lows.length === days.length && highs.length === days.length;

  const all = hasBand ? [...expected, ...lows, ...highs] : expected;
  const bottom = Math.min(...all);
  const spread = Math.max(...all) - bottom;
  const at = (value: number, index: number): Point => ({
    x: (index / (days.length - 1)) * 100,
    y: spread === 0 ? 50 : 100 - PADDING - ((value - bottom) / spread) * (100 - 2 * PADDING),
  });

  const marked = days.findIndex((day) => day.date === markedDate);
  const markedValue = (hasBand ? lows : expected)[marked];
  return {
    line: path(expected.map(at)),
    band: hasBand ? `${path(highs.map(at))} ${path(lows.map(at).reverse()).replace("M", "L")} Z` : null,
    marker: markedValue === undefined ? null : at(markedValue, marked),
  };
}

function path(points: Point[]): string {
  return points.map(({ x, y }, index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
}

export interface BalanceScale {
  from: number;
  to: number;
  ticks: number[];
  /** Whether the safety buffer is close enough to draw without flattening the line. */
  showsBuffer: boolean;
}

/** How far below the balance the buffer may sit, in heights of the drawn figures. */
const BUFFER_REACH = 2;
const TICK_COUNT = 4;

/** An axis fitted to the balances, since starting at zero would flatten a large one into a strip. */
export function balanceScale(
  days: readonly DayForecast[],
  bufferBdt: number | null,
  /** The cautious lowest balance: it includes an extra margin, so it can sit below every drawn day. */
  floorBdt: number | null,
): BalanceScale | null {
  const values = days
    .flatMap((day) => [day.predicted_balance_bdt, day.balance_low_bdt, day.balance_high_bdt])
    .filter((value) => value !== null);
  if (values.length === 0) return null;
  if (floorBdt !== null) values.push(floorBdt);

  const highest = Math.max(...values);
  const lowest = Math.min(...values);
  const showsBuffer = bufferBdt !== null && lowest - bufferBdt <= (highest - lowest) * BUFFER_REACH;
  const bottom = showsBuffer ? Math.min(lowest, bufferBdt) : lowest;
  const step = roundStep((highest - bottom) / TICK_COUNT);
  const from = Math.floor(bottom / step) * step;
  const to = Math.max(Math.ceil(highest / step) * step, from + step);
  const count = Math.round((to - from) / step);
  return { from, to, showsBuffer, ticks: Array.from({ length: count + 1 }, (_, index) => from + index * step) };
}

/** The next 1, 2 or 5 times a power of ten, so the axis reads in round amounts. */
function roundStep(size: number): number {
  if (size <= 1) return 1;
  const power = 10 ** Math.floor(Math.log10(size));
  return ([1, 2, 5].find((multiple) => multiple * power >= size) ?? 10) * power;
}
