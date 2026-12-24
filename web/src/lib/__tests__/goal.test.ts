import { describe, expect, it } from "vitest";
import { goalProgress, parseSavedGoal, today, type SavedGoal } from "@/lib/goal";

const goal: SavedGoal = { goalBdt: 12_000, months: 6, startedOn: "2025-01-01", deposits: [] };
const withSaved = (amountBdt: number): SavedGoal => ({ ...goal, deposits: [{ amountBdt, on: "2025-01-02" }] });

describe("goalProgress", () => {
  it("does not call anyone behind in the first month", () => {
    expect(goalProgress(withSaved(100), "2025-01-20")).toMatchObject({ status: "on_track", expectedBdt: 0 });
  });

  it("does not praise a goal with nothing saved yet", () => {
    expect(goalProgress(goal, "2025-01-20")).toMatchObject({ status: "started", monthsLeft: 6 });
  });

  it("compares with whole months of steady saving", () => {
    expect(goalProgress(withSaved(1_000), "2025-02-05")).toMatchObject({ status: "behind", expectedBdt: 2_000 });
    expect(goalProgress(withSaved(2_000), "2025-02-05").status).toBe("on_track");
  });

  it("spreads what is left over the months left", () => {
    expect(goalProgress(withSaved(2_000), "2025-02-05")).toMatchObject({ monthsLeft: 5, neededMonthlyBdt: 2_000 });
  });

  it("says when the time has run out", () => {
    expect(goalProgress(withSaved(2_000), "2025-08-01")).toMatchObject({ status: "overdue", remainingBdt: 10_000 });
  });

  it("stays at 100% when more than the goal is saved", () => {
    expect(goalProgress(withSaved(15_000), "2025-08-01")).toMatchObject({ status: "reached", percent: 100, remainingBdt: 0 });
  });
});

describe("parseSavedGoal", () => {
  it("accepts what the app saves", () => {
    expect(parseSavedGoal(withSaved(500))).toEqual(withSaved(500));
  });

  it.each([
    null,
    "30000",
    { ...goal, goalBdt: -1 },
    { ...goal, months: 2.5 },
    { ...goal, startedOn: "yesterday" },
    { ...goal, deposits: [{ amountBdt: 0, on: "2025-01-02" }] },
  ])("refuses a damaged entry %#", (raw) => {
    expect(parseSavedGoal(raw)).toBeNull();
  });
});

it("uses the person's own calendar day", () => {
  expect(today(new Date(2025, 0, 5, 0, 30))).toBe("2025-01-05");
});
