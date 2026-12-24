"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import GoalForm, { type GoalRequest } from "@/components/GoalForm";
import { useLanguage } from "@/components/Language";
import PlanResult from "@/components/PlanResult";
import SavedGoal from "@/components/SavedGoal";
import { Loading, NotADecision, PageHeader, QueryView, Section } from "@/components/ui";
import { fetchGoalTemplates, trackEvent } from "@/lib/api";
import { useDeviceEntry } from "@/lib/device-store";
import { isValidGoal, isValidMonths, savedGoalEntry, type SavedGoal as Goal } from "@/lib/goal";
import { formatBDT, formatNumber } from "@/lib/i18n";
import { useQuery } from "@/lib/use-query";

/** Read a number from the address, ignoring anything the form would refuse. */
function numberParam(value: string | null, isValid: (value: number) => boolean): number | null {
  const parsed = value === null ? NaN : Number(value);
  return isValid(parsed) ? parsed : null;
}

function PlanScreen() {
  const { tr } = useLanguage();
  const router = useRouter();
  const params = useSearchParams();
  const goalBdt = numberParam(params.get("goal"), isValidGoal);
  const months = numberParam(params.get("months"), isValidMonths);
  const [saved] = useDeviceEntry(savedGoalEntry);
  const result = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void trackEvent("savings_plan_viewed", { feature: "savings_plan" });
  }, []);

  // The address holds the goal being checked, so a reload or a shared link shows the same answer.
  const askedHere = useRef(false);
  const check = (request: GoalRequest) => {
    askedHere.current = true;
    router.replace(`/plan?goal=${request.goalBdt}&months=${request.months}`, { scroll: false });
  };

  // Wait for the new answer to take its place; scrolling on the click would aim at the old layout.
  useEffect(() => {
    if (askedHere.current) result.current?.scrollIntoView({ block: "start" });
  }, [goalBdt, months]);

  return (
    // Without this the browser holds the list below in place and pushes the answer out of view.
    <div className="[overflow-anchor:none]">
      <PageHeader title={tr("plan.title")} subtitle={tr("plan.subtitle")} />
      <GoalForm key={`${goalBdt}/${months}`} goalBdt={goalBdt} months={months} onSubmit={check} />

      <div ref={result} className="mt-8 scroll-mt-4">
        {goalBdt !== null && months !== null && <PlanResult request={{ goalBdt, months }} onChoose={check} />}
      </div>

      <MyGoal goal={saved} />
      <Templates onChoose={check} />
      <NotADecision />
    </div>
  );
}

/** Removing a goal can be undone until the person leaves the screen. */
function MyGoal({ goal }: { goal: Goal | null }) {
  const { tr } = useLanguage();
  const [, saveGoal] = useDeviceEntry(savedGoalEntry);
  const [lastGoal, setLastGoal] = useState<Goal | null>(goal);
  if (goal && goal !== lastGoal) setLastGoal(goal);

  if (goal) {
    return (
      <Section title={tr("goal.title")}>
        <SavedGoal goal={goal} />
      </Section>
    );
  }
  if (!lastGoal) return null;
  return (
    <p role="status" className="flex flex-wrap items-center gap-x-4 border-t border-rule py-4">
      {tr("goal.removed")}
      <button type="button" className="link-btn" onClick={() => saveGoal(lastGoal)}>
        {tr("state.undo")}
      </button>
    </p>
  );
}

function Templates({ onChoose }: { onChoose: (request: GoalRequest) => void }) {
  const { lang, tr } = useLanguage();
  const templates = useQuery("goal-templates", fetchGoalTemplates);
  return (
    <Section title={tr("plan.templates")} note={tr("plan.templatesNote")}>
      <QueryView query={templates}>
        {(data) => (
          <ul className="divide-y divide-rule">
            {data.templates.map((template) => {
              const label = lang === "bn" ? template.label_bn : template.label_en;
              return (
                <li key={template.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <h3 className="font-sans text-base">{label}</h3>
                    <p className="tabular text-sm">
                      {tr("plan.templateLine", {
                        amount: formatBDT(template.suggested_goal_bdt, lang),
                        months: formatNumber(template.default_months, lang),
                      })}
                    </p>
                    <p className="text-sm text-muted">
                      {lang === "bn" ? template.description_bn : template.description_en}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    aria-label={`${tr("plan.submit")}: ${label}`}
                    onClick={() =>
                      onChoose({ goalBdt: template.suggested_goal_bdt, months: template.default_months })
                    }
                  >
                    {tr("plan.submit")}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </QueryView>
    </Section>
  );
}

export default function PlanPage() {
  return (
    <Suspense fallback={<Loading />}>
      <PlanScreen />
    </Suspense>
  );
}
