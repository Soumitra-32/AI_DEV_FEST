"use client";

import Link from "next/link";
import Feedback from "@/components/Feedback";
import { useLanguage } from "@/components/Language";
import { Explanation, Meter, NotADecision, PageHeader, QueryView, Section } from "@/components/ui";
import { fetchHealthCoach } from "@/lib/api";
import type { HealthCoachResponse, HealthFactor } from "@/lib/api-types";
import { formatNumber, type MessageKey } from "@/lib/i18n";
import { bandName } from "@/lib/labels";
import { useQuery } from "@/lib/use-query";

/** Where someone can act on each habit. */
const NEXT_STEP: Partial<Record<string, { href: string; label: MessageKey }>> = {
  fee_burden: { href: "/spending", label: "health.next.spending" },
  cash_dependency: { href: "/spending", label: "health.next.spending" },
  income_regularity: { href: "/forecast", label: "health.next.forecast" },
  balance_cushion: { href: "/plan", label: "health.next.plan" },
  shortfall_freedom: { href: "/forecast", label: "health.next.forecast" },
};

export default function HealthPage() {
  const { tr } = useLanguage();
  const coach = useQuery("health-coach", fetchHealthCoach);
  return (
    <>
      <PageHeader title={tr("health.title")} subtitle={tr("health.subtitle")} />
      <QueryView query={coach}>{(data) => <Reading coach={data} />}</QueryView>
      <NotADecision />
    </>
  );
}

function Reading({ coach }: { coach: HealthCoachResponse }) {
  const { lang, tr } = useLanguage();
  const label = (factor: HealthFactor) => (lang === "bn" ? factor.label_bn : factor.label_en);
  const weakest = coach.factors
    .filter((factor) => factor.share < 1)
    .sort((a, b) => a.share - b.share)
    .at(0);
  const next = weakest && NEXT_STEP[weakest.key];

  return (
    <>
      <div className="pb-7">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <strong className="tabular font-serif text-5xl">{formatNumber(coach.score, lang)}</strong>
          <span className="text-muted">{tr("health.outOf", { max: formatNumber(coach.score_max, lang) })}</span>
          <strong>{bandName(coach.band, lang)}</strong>
        </p>
        {weakest && next && (
          <>
            <p className="mt-4">{tr("health.nextStep", { factor: label(weakest) })}</p>
            <Link href={next.href} className="btn btn-primary mt-3">
              {tr(next.label)}
            </Link>
          </>
        )}
      </div>
      <Section title={tr("health.factors")}>
        <ul className="space-y-5">
          {coach.factors.map((factor) => (
            <li key={factor.key}>
              <div className="flex justify-between gap-4">
                <h3 className="font-sans text-base">{label(factor)}</h3>
                <span className="tabular text-sm">
                  {tr("health.points", {
                    points: formatNumber(factor.points, lang, 1),
                    max: formatNumber(factor.max_points, lang),
                  })}
                </span>
              </div>
              <div className="mt-1.5">
                <Meter percent={factor.share * 100} label={label(factor)} />
              </div>
              <p className="mt-1.5 text-sm text-muted">{lang === "bn" ? factor.detail_bn : factor.detail_en}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Explanation assumption={[tr("health.method")]} />
      <Feedback feature="health_coach" />
    </>
  );
}
