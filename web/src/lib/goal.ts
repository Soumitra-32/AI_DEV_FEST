import type { DeviceEntry } from "./device-store";

export const MAX_GOAL_BDT = 10_000_000;
export const MAX_MONTHS = 36;

export interface Deposit {
  amountBdt: number;
  /** ISO date the person recorded it. */
  on: string;
}

export interface SavedGoal {
  goalBdt: number;
  months: number;
  /** ISO date the goal was saved. */
  startedOn: string;
  deposits: Deposit[];
}

const DAYS_PER_MONTH = 30.44;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDeposit(value: unknown): value is Deposit {
  return (
    isRecord(value) &&
    typeof value.amountBdt === "number" &&
    value.amountBdt > 0 &&
    typeof value.on === "string" &&
    ISO_DATE.test(value.on)
  );
}

export function parseSavedGoal(raw: unknown): SavedGoal | null {
  if (!isRecord(raw)) return null;
  const { goalBdt, months, startedOn, deposits } = raw;
  if (typeof goalBdt !== "number" || !isValidGoal(goalBdt)) return null;
  if (typeof months !== "number" || !isValidMonths(months)) return null;
  if (typeof startedOn !== "string" || !ISO_DATE.test(startedOn)) return null;
  if (!Array.isArray(deposits) || !deposits.every(isDeposit)) return null;
  return { goalBdt, months, startedOn, deposits };
}

export const savedGoalEntry: DeviceEntry<SavedGoal> = { key: "shonchoy_goal", parse: parseSavedGoal };

export function isValidGoal(amount: number): boolean {
  return Number.isFinite(amount) && amount > 0 && amount <= MAX_GOAL_BDT;
}

export function isValidMonths(months: number): boolean {
  return Number.isInteger(months) && months >= 1 && months <= MAX_MONTHS;
}

/** Today on the person's own calendar, not in UTC. */
export function today(now: Date = new Date()): string {
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export interface GoalProgress {
  savedBdt: number;
  remainingBdt: number;
  /** 0 to 100, never above. */
  percent: number;
  /** What steady saving would have reached by now. */
  expectedBdt: number;
  status: "started" | "reached" | "on_track" | "behind" | "overdue";
  monthsLeft: number;
  /** What each remaining month needs from here on. */
  neededMonthlyBdt: number;
}

export function goalProgress(goal: SavedGoal, on: string): GoalProgress {
  const savedBdt = goal.deposits.reduce((sum, deposit) => sum + deposit.amountBdt, 0);
  const elapsedDays = Math.max(0, (Date.parse(on) - Date.parse(goal.startedOn)) / 86_400_000);
  const elapsedMonths = elapsedDays / DAYS_PER_MONTH;
  // Judged on whole months: nobody is "behind" the day after starting.
  const expectedBdt = Math.min(goal.goalBdt, (goal.goalBdt / goal.months) * Math.floor(elapsedMonths));
  const remainingBdt = Math.max(0, goal.goalBdt - savedBdt);
  const overdue = elapsedMonths >= goal.months;
  const monthsLeft = Math.max(0, Math.ceil(goal.months - elapsedMonths));

  let status: GoalProgress["status"] = "on_track";
  if (remainingBdt === 0) status = "reached";
  else if (overdue) status = "overdue";
  else if (savedBdt < expectedBdt) status = "behind";
  else if (savedBdt === 0) status = "started";

  return {
    savedBdt,
    remainingBdt,
    percent: Math.min(100, (savedBdt / goal.goalBdt) * 100),
    expectedBdt,
    status,
    monthsLeft,
    neededMonthlyBdt: remainingBdt / Math.max(1, monthsLeft),
  };
}
