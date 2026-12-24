"use client";

import { useId, useState, type FormEvent } from "react";
import { isValidGoal, isValidMonths, MAX_GOAL_BDT, MAX_MONTHS } from "@/lib/goal";
import { formatBDT, formatNumber, parseAmount } from "@/lib/i18n";
import { useLanguage } from "./Language";

export interface GoalRequest {
  goalBdt: number;
  months: number;
}

function Field({
  label,
  value,
  error,
  onChange,
}: {
  label: string;
  value: string;
  error: string | null;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const errorId = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
      <input
        id={id}
        className="field mt-1 text-lg font-semibold"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        aria-invalid={error !== null}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Accepts Bangla or English digits. Give it a new `key` to start again from other values. */
export default function GoalForm({
  goalBdt,
  months,
  onSubmit,
}: {
  goalBdt: number | null;
  months: number | null;
  onSubmit: (request: GoalRequest) => void;
}) {
  const { lang, tr } = useLanguage();
  // `null` until someone types: the saved language arrives after the first render, and the digits must follow it.
  const [typedGoal, setTypedGoal] = useState<string | null>(null);
  const [typedMonths, setTypedMonths] = useState<string | null>(null);
  const goalText = typedGoal ?? (goalBdt === null ? "" : formatNumber(goalBdt, lang));
  const monthsText = typedMonths ?? (months === null ? "" : formatNumber(months, lang));
  const [showErrors, setShowErrors] = useState(false);
  const request = { goalBdt: parseAmount(goalText), months: parseAmount(monthsText) };
  const goalOk = isValidGoal(request.goalBdt);
  const monthsOk = isValidMonths(request.months);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    if (goalOk && monthsOk) onSubmit(request);
  };

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-x-3 gap-y-4 sm:grid-cols-[2fr_1fr_auto]">
      <Field
        label={tr("plan.goal")}
        value={goalText}
        onChange={setTypedGoal}
        error={showErrors && !goalOk ? tr("plan.goalError", { max: formatBDT(MAX_GOAL_BDT, lang) }) : null}
      />
      <Field
        label={tr("plan.months")}
        value={monthsText}
        onChange={setTypedMonths}
        error={showErrors && !monthsOk ? tr("plan.monthsError", { max: formatNumber(MAX_MONTHS, lang) }) : null}
      />
      <button type="submit" className="btn btn-primary min-h-12 sm:mt-7">
        {tr("plan.submit")}
      </button>
    </form>
  );
}
