"use client";

import { useId, useState, type FormEvent } from "react";
import { useDeviceEntry } from "@/lib/device-store";
import { goalProgress, isValidGoal, savedGoalEntry, today, type SavedGoal as Goal } from "@/lib/goal";
import { formatBDT, formatNumber, parseAmount } from "@/lib/i18n";
import { useLanguage } from "./Language";
import { Meter } from "./ui";

/** Progress towards the goal kept on this device. `compact` leaves out the controls. */
export default function SavedGoal({ goal, compact = false }: { goal: Goal; compact?: boolean }) {
  const { lang, tr } = useLanguage();
  const progress = goalProgress(goal, today());
  const summary = tr("goal.of", {
    saved: formatBDT(progress.savedBdt, lang),
    goal: formatBDT(goal.goalBdt, lang),
  });
  return (
    <div>
      <p className="mb-2 font-semibold">{summary}</p>
      <Meter percent={progress.percent} label={summary} />
      <p className={`mt-2 text-sm ${progress.status === "reached" ? "font-semibold text-accent" : "text-muted"}`}>
        {tr(`goal.status.${progress.status}`, {
          months: formatNumber(progress.monthsLeft, lang),
          monthly: formatBDT(Math.ceil(progress.neededMonthlyBdt), lang),
          expected: formatBDT(progress.expectedBdt, lang),
          remaining: formatBDT(progress.remainingBdt, lang),
        })}
      </p>
      {!compact && <GoalControls goal={goal} />}
    </div>
  );
}

function GoalControls({ goal }: { goal: Goal }) {
  const { lang, tr } = useLanguage();
  const [, saveGoal] = useDeviceEntry(savedGoalEntry);
  const inputId = useId();
  const errorId = useId();
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const last = goal.deposits.at(-1);

  const addDeposit = (event: FormEvent) => {
    event.preventDefault();
    const amountBdt = parseAmount(text);
    if (!isValidGoal(amountBdt)) {
      setInvalid(true);
      return;
    }
    saveGoal({ ...goal, deposits: [...goal.deposits, { amountBdt, on: today() }] });
    setText("");
    setInvalid(false);
  };

  return (
    <div className="mt-5">
      <form onSubmit={addDeposit} noValidate>
        <label htmlFor={inputId} className="text-sm">
          {tr("goal.add")}
        </label>
        <div className="mt-1 flex max-w-sm gap-2">
          <input
            id={inputId}
            className="field"
            inputMode="numeric"
            autoComplete="off"
            value={text}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
            onChange={(event) => {
              setText(event.target.value);
              setInvalid(false);
            }}
          />
          <button type="submit" className="btn shrink-0 whitespace-nowrap">
            {tr("goal.addSubmit")}
          </button>
        </div>
        {invalid && (
          <p id={errorId} role="alert" className="mt-1 text-sm text-alert">
            {tr("goal.addError")}
          </p>
        )}
      </form>
      <p className="mt-2 text-sm text-muted">{tr("goal.manual")}</p>
      <div className="mt-2 flex flex-wrap gap-x-6">
        {last && (
          <button
            type="button"
            className="link-btn"
            onClick={() => saveGoal({ ...goal, deposits: goal.deposits.slice(0, -1) })}
          >
            {tr("goal.undoLast", { amount: formatBDT(last.amountBdt, lang) })}
          </button>
        )}
        <button type="button" className="link-btn" onClick={() => saveGoal(null)}>
          {tr("goal.remove")}
        </button>
      </div>
    </div>
  );
}
