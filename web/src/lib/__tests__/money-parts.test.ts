import { describe, expect, it } from "vitest";
import { balanceSplit, incomeSplit, spendingSplit, type MoneySplit } from "@/lib/money-parts";
import * as fixtures from "@/test/fixtures";

const sum = ({ parts }: MoneySplit) => parts.reduce((total, part) => total + part.amountBdt, 0);
const keys = ({ parts }: MoneySplit) => parts.map((part) => part.key);
const safe = fixtures.forecast.safe_to_spend;
if (!safe) throw new Error("the fixture needs an amount that is safe to spend");

describe("balanceSplit", () => {
  it("divides the whole balance and nothing more", () => {
    const split = balanceSplit(fixtures.forecast);
    expect(split && keys(split)).toEqual(["free", "buffer", "usual"]);
    expect(split && sum(split)).toBeCloseTo(fixtures.forecast.opening_balance_bdt ?? NaN, 1);
  });

  it("shows no free part when the lowest day already eats into the buffer", () => {
    const split = balanceSplit({
      ...fixtures.forecast,
      opening_balance_bdt: 5000,
      safe_to_spend: { ...safe, amount_bdt: 0, lowest_balance_bdt: 2000 },
    });
    expect(split?.parts).toEqual([
      { key: "buffer", amountBdt: 2000 },
      { key: "usual", amountBdt: 3000 },
    ]);
  });

  it("gives the whole balance to usual spending when it may run out", () => {
    const split = balanceSplit({
      ...fixtures.forecast,
      opening_balance_bdt: 5000,
      safe_to_spend: { ...safe, amount_bdt: 0, lowest_balance_bdt: -700 },
    });
    expect(split?.parts).toEqual([{ key: "usual", amountBdt: 5000 }]);
  });

  it("stays away when the parts could not add up", () => {
    expect(balanceSplit({ ...fixtures.forecast, opening_balance_bdt: null })).toBeNull();
    expect(balanceSplit({ ...fixtures.forecast, safe_to_spend: null })).toBeNull();
    const growing = { ...fixtures.forecast, opening_balance_bdt: 1000, safe_to_spend: { ...safe, lowest_balance_bdt: 1500 } };
    expect(balanceSplit(growing)).toBeNull();
  });
});

describe("spending and income", () => {
  it("counts what the API did not name as one part", () => {
    const split = spendingSplit(fixtures.overview);
    expect(keys(split).at(-1)).toBe("rest");
    expect(sum(split)).toBeCloseTo(fixtures.overview.outflow_bdt, 1);
  });

  it("accounts for all the money that came in", () => {
    const split = incomeSplit(fixtures.overview);
    expect(split.totalBdt).toBe(fixtures.overview.inflow_bdt);
    expect(sum(split)).toBeCloseTo(split.totalBdt, 1);
  });

  it("measures against the spending when more went out than came in", () => {
    const { outflow_bdt: out, fee_bdt: fee } = fixtures.overview;
    const split = incomeSplit({ ...fixtures.overview, inflow_bdt: 1000, left_over_bdt: 1000 - out - fee });
    expect(split.totalBdt).toBe(out + fee);
    expect(keys(split)).not.toContain("left");
    expect(sum(split)).toBeCloseTo(split.totalBdt, 1);
  });
});
