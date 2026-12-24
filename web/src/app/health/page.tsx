"use client";

import Link from "next/link";
import { BandScale, PartsBar, Swatch } from "@/components/bars";
import Icon from "@/components/icons";
import { useLanguage } from "@/components/Language";
import PageEnd from "@/components/PageEnd";
import { Card, Explanation, Figure, Loading, PageHeader, QueryView } from "@/components/ui";
import { fetchHealthCoach } from "@/lib/api";
import type { HealthCoachResponse, HealthFactor } from "@/lib/api-types";
import { HEALTH_BANDS } from "@/lib/health-bands";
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
  const { lang, tr } = useLanguage();
  const coach = useQuery("health-coach", fetchHealthCoach);
  return (
    <>
      <PageHeader
        title={coach.data ? tr("health.titleBand", { band: bandName(coach.data.band, lang) }) : tr("health.title")}
        note={tr("health.subtitle")}
      />
      <QueryView
        query={coach}
        loading={
          <div className="card">
            <Loading figure rows={5} />
          </div>
        }
      >
        {(data) => (
          <div className="cards">
            <Score coach={data} />
            <Habits coach={data} />
            <Explanation assumption={[tr("health.method")]} />
          </div>
        )}
      </QueryView>
      <PageEnd feature={coach.data ? "health_coach" : undefined} />
    </>
  );
}

/** The habit with the most room to improve comes first. */
const weakestFirst = (factors: HealthFactor[]) => [...factors].sort((a, b) => a.share - b.share);

function Score({ coach }: { coach: HealthCoachResponse }) {
  const { lang, tr } = useLanguage();
  const lost = coach.factors.reduce((sum, factor) => sum + factor.max_points - factor.points, 0);
  return (
    <section className="card">
      <div className="grid items-center gap-x-12 gap-y-6 md:grid-cols-[auto_minmax(0,1fr)]">
        <Figure unit={tr("health.outOf", { max: formatNumber(coach.score_max, lang) })}>
          {formatNumber(coach.score, lang)}
        </Figure>
        <BandScale
          at={(coach.score / coach.score_max) * 100}
          current={coach.band}
          bands={HEALTH_BANDS.map(({ band, from }, index) => ({
            key: band,
            label: bandName(band, lang),
            size: (HEALTH_BANDS[index + 1]?.from ?? coach.score_max) - from,
          }))}
        />
      </div>
      <div className="mt-6 border-t border-rule pt-5">
        <h2>{tr("health.pointsTitle")}</h2>
        <p className="mt-1 mb-4 text-sm text-muted">{tr("health.pointsNote", { lost: formatNumber(lost, lang) })}</p>
        <PartsBar
          label={tr("health.pointsTitle")}
          parts={weakestFirst(coach.factors).map((factor) => ({
            key: factor.key,
            size: factor.max_points,
            filled: factor.share,
            label: lang === "bn" ? factor.label_bn : factor.label_en,
            value: tr("health.points", {
              points: formatNumber(factor.points, lang, 1),
              max: formatNumber(factor.max_points, lang),
            }),
          }))}
        />
      </div>
    </section>
  );
}

/** What each habit rests on, with a next step wherever points were lost. */
function Habits({ coach }: { coach: HealthCoachResponse }) {
  const { lang, tr } = useLanguage();
  return (
    <Card title={tr("health.factors")}>
      <ul className="divide-y divide-rule border-t border-rule">
        {weakestFirst(coach.factors).map((factor) => {
          const next = factor.share < 1 ? NEXT_STEP[factor.key] : undefined;
          return (
            <li key={factor.key} className="flex flex-wrap items-center justify-between gap-x-6 py-3">
              <div>
                <h3>
                  <Swatch name={factor.key} />
                  {lang === "bn" ? factor.label_bn : factor.label_en}
                </h3>
                <p className="text-sm text-muted">{lang === "bn" ? factor.detail_bn : factor.detail_en}</p>
              </div>
              {next && (
                <Link href={next.href} className="link-btn">
                  {tr(next.label)}
                  <Icon name="arrow" size={18} />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
