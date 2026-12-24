"use client";

import { useId } from "react";
import { fetchSavingsPlan, trackEvent } from "@/lib/api";
import type { SavingsPlanResponse } from "@/lib/api-types";
import { useDeviceEntry } from "@/lib/device-store";
import { planBasis, reachableTarget, tradeOffText } from "@/lib/explain";
import { isValidGoal, isValidMonths, savedGoalEntry, today } from "@/lib/goal";
import { formatBDT, formatDayMonth, formatNumber } from "@/lib/i18n";
import { useQuery } from "@/lib/use-query";
import Feedback from "./Feedback";
import type { GoalRequest } from "./GoalForm";
import Icon from "./icons";
import { useLanguage } from "./Language";
import { CompareBars } from "./bars";
import { Card, Explanation, Loading, QueryView } from "./ui";

async function checkGoal({ goalBdt, months }: GoalRequest): Promise<SavingsPlanResponse> {
  const plan = await fetchSavingsPlan({ goal_bdt: goalBdt, months });
  void trackEvent("savings_plan_created", { feature: "savings_plan", properties: { months } });
  return plan;
}

interface PlanResultProps {
  request: GoalRequest;
  onChoose: (request: GoalRequest) => void;
}

/** Where the plan screen shows the saved goal, so a result can link to it. */
export const MY_GOAL_ID = "my-goal";

export default function PlanResult({ request, onChoose }: PlanResultProps) {
  const query = useQuery(`${request.goalBdt}/${request.months}`, () => checkGoal(request));
  const loading = (
    <div className="card">
      <Loading figure />
    </div>
  );
  return (
    <QueryView query={query} loading={loading}>
      {(plan) => <Plan plan={plan} onChoose={onChoose} />}
    </QueryView>
  );
}

function Plan({ plan, onChoose }: { plan: SavingsPlanResponse; onChoose: PlanResultProps["onChoose"] }) {
  const { lang, tr } = useLanguage();
  const titleId = useId();
  // A goal that fits needs no change, and saying so once is enough.
  const changes = plan.trade_offs.filter((option) => option.code !== "fits");
  const money = (amount: number) => formatBDT(amount, lang);
  const required = money(plan.required_monthly_bdt);
  const feasible = money(plan.feasible_monthly_bdt);

  return (
    <div className="cards">
      <section aria-labelledby={titleId} className="card appear">
        <h2 id={titleId} className="text-base font-medium text-muted">
          {tr("plan.templateLine", { amount: money(plan.goal_bdt), months: formatNumber(plan.months, lang) })}
        </h2>
        <p className="mt-1 flex items-center gap-3 text-4xl font-semibold tracking-tight md:text-5xl">
          <span className={plan.feasible ? "text-accent" : "text-alert"}>
            <Icon name={plan.feasible ? "check" : "alert"} size={32} />
          </span>
          {tr(plan.feasible ? "plan.yes" : "plan.no")}
        </p>
        <p className="mt-2 text-lg">{tr(plan.feasible ? "plan.fits" : "plan.doesNotFit", { required, feasible })}</p>
        <div className="mt-6">
          <CompareBars
            rows={[
              { label: tr("plan.feasible"), value: feasible, amount: plan.feasible_monthly_bdt, tone: "accent" },
              { label: tr("plan.required"), value: required, amount: plan.required_monthly_bdt, tone: "rest" },
            ]}
          />
        </div>
        <p className="mt-4 text-sm text-muted">
          {tr("plan.howMuch", {
            surplus: money(plan.forecasted_surplus_bdt),
            share: money(plan.buffer_monthly_bdt),
            buffer: money(plan.safety_buffer_bdt),
          })}
        </p>
        {plan.pressure_days.length > 0 && (
          <p className="mt-4 text-sm">
            {tr("plan.tightDays", { dates: plan.pressure_days.map((day) => formatDayMonth(day, lang)).join(", ") })}
          </p>
        )}
        <SaveGoal plan={plan} />
      </section>

      <Card title={tr("plan.options")}>
        <ul className="divide-y divide-rule border-t border-rule">
          {plan.feasible && <li className="py-3">{tr("plan.option.fits")}</li>}
          {changes.map((option) => {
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
                  <h3>{tr(`plan.option.${option.kind}`)}</h3>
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
            <h3>{tr("plan.option.nothing")}</h3>
            <p className="text-sm">
              {tr("plan.option.nothingBody", {
                months: formatNumber(plan.do_nothing.horizon_months, lang),
                fee: money(plan.do_nothing.estimated_cost_bdt),
              })}
            </p>
          </li>
        </ul>
      </Card>

      <Explanation assumption={[planBasis(plan, lang), tr("plan.assumption.buffer"), tr("plan.assumption.promise")]} />
      <Feedback feature="savings_plan" />
    </div>
  );
}

function SaveGoal({ plan }: { plan: SavingsPlanResponse }) {
  const { tr } = useLanguage();
  const [saved, saveGoal] = useDeviceEntry(savedGoalEntry);
  if (saved && saved.goalBdt === plan.goal_bdt && saved.months === plan.months) {
    return (
      <p role="status" className="mt-5 flex flex-wrap items-center gap-x-4">
        <span className="flex items-center gap-2 font-semibold">
          <Icon name="check" size={20} />
          {tr("plan.saved")}
        </span>
        <a href={`#${MY_GOAL_ID}`} className="link-btn">
          {tr("home.goalOpen")}
        </a>
      </p>
    );
  }

  return (
    <div className="mt-5">
      <button
        type="button"
        className="btn btn-primary"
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
