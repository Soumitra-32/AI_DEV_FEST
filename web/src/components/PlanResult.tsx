"use client";

import { fetchSavingsPlan, trackEvent } from "@/lib/api";
import type { SavingsPlanResponse } from "@/lib/api-types";
import { useDeviceEntry } from "@/lib/device-store";
import { planBasis, reachableTarget, tradeOffText } from "@/lib/explain";
import { isValidGoal, isValidMonths, savedGoalEntry, today } from "@/lib/goal";
import { formatBDT, formatDayMonth, formatNumber } from "@/lib/i18n";
import { useQuery } from "@/lib/use-query";
import Feedback from "./Feedback";
import type { GoalRequest } from "./GoalForm";
import { useLanguage } from "./Language";
import { Explanation, Ledger, LedgerRow, QueryView, Section } from "./ui";

async function checkGoal({ goalBdt, months }: GoalRequest): Promise<SavingsPlanResponse> {
  const plan = await fetchSavingsPlan({ goal_bdt: goalBdt, months });
  void trackEvent("savings_plan_created", { feature: "savings_plan", properties: { months } });
  return plan;
}

interface PlanResultProps {
  request: GoalRequest;
  onChoose: (request: GoalRequest) => void;
}

export default function PlanResult({ request, onChoose }: PlanResultProps) {
  const query = useQuery(`${request.goalBdt}/${request.months}`, () => checkGoal(request));
  return <QueryView query={query}>{(plan) => <Plan plan={plan} onChoose={onChoose} />}</QueryView>;
}

function Plan({ plan, onChoose }: { plan: SavingsPlanResponse; onChoose: PlanResultProps["onChoose"] }) {
  const { lang, tr } = useLanguage();
  const money = (amount: number) => formatBDT(amount, lang);
  const required = money(plan.required_monthly_bdt);
  const feasible = money(plan.feasible_monthly_bdt);

  return (
    <>
      <Section title={tr("plan.templateLine", { amount: money(plan.goal_bdt), months: formatNumber(plan.months, lang) })}>
        <p className={`border-l-4 pl-3 font-semibold ${plan.feasible ? "border-accent" : "border-alert"}`}>
          {tr(plan.feasible ? "plan.fits" : "plan.doesNotFit", { required, feasible })}
        </p>
        <div className="mt-5">
          <Ledger>
            <LedgerRow label={tr("plan.surplus")} value={money(plan.forecasted_surplus_bdt)} />
            <LedgerRow
              label={tr("plan.buffer", { buffer: money(plan.safety_buffer_bdt) })}
              value={money(-plan.buffer_monthly_bdt)}
            />
            <LedgerRow total label={tr("plan.feasible")} value={feasible} />
            <LedgerRow label={tr("plan.required")} value={required} />
          </Ledger>
        </div>
        {plan.pressure_days.length > 0 && (
          <p className="mt-4 text-sm">
            {tr("plan.tightDays", { dates: plan.pressure_days.map((day) => formatDayMonth(day, lang)).join(", ") })}
          </p>
        )}
        <SaveGoal plan={plan} />
      </Section>

      <Section title={tr("plan.options")}>
        <ul className="divide-y divide-rule">
          {plan.trade_offs.map((option) => {
            const goalBdt = reachableTarget(option);
            const canCheck =
              (option.code === "reduce_to" || option.code === "extend_to") &&
              goalBdt !== null &&
              isValidGoal(goalBdt) &&
              option.months !== null &&
              isValidMonths(option.months);
            return (
              <li key={option.kind} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-64">
                  <h3 className="font-sans text-base">{tr(`plan.option.${option.kind}`)}</h3>
                  <p className="text-sm">{tradeOffText(option, lang)}</p>
                </div>
                {canCheck && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onChoose({ goalBdt, months: option.months ?? plan.months })}
                  >
                    {tr("plan.use")}
                  </button>
                )}
              </li>
            );
          })}
          <li className="py-3">
            <h3 className="font-sans text-base">{tr("plan.option.nothing")}</h3>
            <p className="text-sm">
              {tr("plan.option.nothingBody", {
                months: formatNumber(plan.do_nothing.horizon_months, lang),
                fee: money(plan.do_nothing.estimated_cost_bdt),
              })}
            </p>
          </li>
        </ul>
      </Section>

      <Explanation assumption={[planBasis(plan, lang), tr("plan.assumption.buffer"), tr("plan.assumption.promise")]} />
      <Feedback feature="savings_plan" />
    </>
  );
}

function SaveGoal({ plan }: { plan: SavingsPlanResponse }) {
  const { tr } = useLanguage();
  const [saved, saveGoal] = useDeviceEntry(savedGoalEntry);
  if (saved && saved.goalBdt === plan.goal_bdt && saved.months === plan.months) return null;

  return (
    <div className="mt-5">
      <button
        type="button"
        className="btn"
        onClick={() => saveGoal({ goalBdt: plan.goal_bdt, months: plan.months, startedOn: today(), deposits: [] })}
      >
        {tr(saved ? "plan.replace" : "plan.save")}
      </button>
      <p className="mt-1.5 text-sm text-muted">
        {saved && `${tr("plan.replaceNote")} `}
        {tr("plan.saveNote")}
      </p>
    </div>
  );
}
