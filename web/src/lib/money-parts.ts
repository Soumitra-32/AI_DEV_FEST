import type { ForecastResponse, OverviewResponse } from "./api-types";

export interface MoneyPart {
  key: string;
  amountBdt: number;
}

export interface MoneySplit {
  totalBdt: number;
  parts: MoneyPart[];
}

/** Below this a part would round to ৳0. */
const SMALLEST_SHOWN_BDT = 0.5;
const visible = (parts: MoneyPart[]) => parts.filter((part) => part.amountBdt >= SMALLEST_SHOWN_BDT);

/**
 * What today's balance is needed for: free to spend, the safety buffer, and what
 * usual spending may use up before the lowest day. The three add up to the balance.
 *
 * `null` when they cannot: no balance, or one that only grows from here.
 */
export function balanceSplit({ opening_balance_bdt: balance, safe_to_spend: safe }: ForecastResponse): MoneySplit | null {
  if (balance === null || balance <= 0 || !safe) return null;
  const lowest = Math.max(0, safe.lowest_balance_bdt);
  if (lowest > balance) return null;
  const free = Math.min(safe.amount_bdt, lowest);
  return {
    totalBdt: balance,
    parts: visible([
      { key: "free", amountBdt: free },
      { key: "buffer", amountBdt: lowest - free },
      { key: "usual", amountBdt: balance - lowest },
    ]),
  };
}

/** The named categories, then everything the API did not name. */
export function spendingSplit(overview: OverviewResponse): MoneySplit {
  const named = overview.top_categories.map(({ key, amount_bdt }) => ({ key, amountBdt: amount_bdt }));
  const rest = overview.outflow_bdt - named.reduce((sum, part) => sum + part.amountBdt, 0);
  return { totalBdt: overview.outflow_bdt, parts: visible([...named, { key: "rest", amountBdt: rest }]) };
}

/** Where the money that came in went. When more went out than came in, nothing is left over to show. */
export function incomeSplit(overview: OverviewResponse): MoneySplit {
  const parts = visible([
    ...spendingSplit(overview).parts,
    { key: "fees", amountBdt: overview.fee_bdt },
    { key: "left", amountBdt: overview.left_over_bdt },
  ]);
  return { totalBdt: Math.max(overview.inflow_bdt, overview.outflow_bdt + overview.fee_bdt), parts };
}
