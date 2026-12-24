import { describe, expect, it } from "vitest";
import type { DayForecast } from "@/lib/api-types";
import { balanceLine, balanceScale } from "@/lib/balance-line";
import * as fixtures from "@/test/fixtures";

const [template] = fixtures.forecast.days;
if (!template) throw new Error("the fixture has no days");

const day = (date: string, balance: number | null, low: number | null, high: number | null): DayForecast => ({
  ...template,
  date,
  predicted_balance_bdt: balance,
  balance_low_bdt: low,
  balance_high_bdt: high,
});

describe("balanceLine", () => {
  it("draws higher balances higher up and marks the day on the cautious edge", () => {
    const drawn = balanceLine([day("a", 100, 50, 150), day("b", 100, 0, 200)], "b");
    expect(drawn?.line).toBe("M0.00 50.00 L100.00 50.00");
    expect(drawn?.band).toBe("M0.00 29.00 L100.00 8.00 L100.00 92.00 L0.00 71.00 Z");
    expect(drawn?.marker).toEqual({ x: 100, y: 92 });
  });

  it("drops the range when a day is missing one, and marks the line instead", () => {
    const drawn = balanceLine([day("a", 200, null, null), day("b", 100, 0, 200)], "b");
    expect(drawn?.band).toBeNull();
    expect(drawn?.marker).toEqual({ x: 100, y: 92 });
  });

  it("stays level when nothing changes", () => {
    expect(balanceLine([day("a", 5, null, null), day("b", 5, null, null)], null)).toEqual({
      line: "M0.00 50.00 L100.00 50.00",
      band: null,
      marker: null,
    });
  });

  it("draws nothing without a balance for every day", () => {
    expect(balanceLine([day("a", 100, 50, 150), day("b", null, null, null)], "a")).toBeNull();
    expect(balanceLine([day("a", 100, 50, 150)], "a")).toBeNull();
  });
});

describe("balanceScale", () => {
  it("fits round amounts around a balance far above the buffer", () => {
    expect(balanceScale([day("a", 58000, 54471, 60000), day("b", 63000, 56000, 67000)], 3185, null)).toEqual({
      from: 50000,
      to: 70000,
      ticks: [50000, 55000, 60000, 65000, 70000],
      showsBuffer: false,
    });
  });

  it("makes room for the buffer when the balance comes near it", () => {
    const scale = balanceScale([day("a", 9000, 5000, 11000), day("b", 6000, 3500, 9000)], 3185, null);
    expect(scale?.showsBuffer).toBe(true);
    expect(scale?.from).toBeLessThanOrEqual(3185);
  });

  it("includes a cautious low that sits below every drawn day", () => {
    const days = [day("a", 58000, 56000, 60000), day("b", 63000, 55437, 67000)];
    expect(balanceScale(days, 3185, 54471)?.from).toBeLessThanOrEqual(54471);
  });

  it("reaches below zero, and still has a height when nothing changes", () => {
    expect(balanceScale([day("a", -300, null, null), day("b", 700, null, null)], null, null)?.from).toBeLessThanOrEqual(-300);
    const flat = balanceScale([day("a", 500, null, null), day("b", 500, null, null)], null, null);
    expect(flat && flat.to > flat.from).toBe(true);
  });

  it("has nothing to scale without a balance", () => {
    expect(balanceScale([day("a", null, null, null)], 3185, null)).toBeNull();
  });
});
