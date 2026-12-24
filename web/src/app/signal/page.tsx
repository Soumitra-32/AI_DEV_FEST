"use client";

import { BandScale } from "@/components/bars";
import { useLanguage } from "@/components/Language";
import PageEnd from "@/components/PageEnd";
import { Card, Loading, PageHeader, QueryView } from "@/components/ui";
import { fetchConsistency } from "@/lib/api";
import type { ConsistencyBand, ConsistencySignalResponse } from "@/lib/api-types";
import { formatNumber } from "@/lib/i18n";
import { bandName } from "@/lib/labels";
import { useQuery } from "@/lib/use-query";

const LEVELS: readonly ConsistencyBand[] = ["Building", "Steady", "Strong"];

export default function SignalPage() {
  const { lang, tr } = useLanguage();
  const signal = useQuery(lang, () => fetchConsistency(lang));
  return (
    <>
      <PageHeader
        title={signal.data ? tr("signal.titleBand", { band: bandName(signal.data.band, lang) }) : tr("signal.title")}
        note={tr("signal.subtitle")}
      />
      <QueryView
        query={signal}
        loading={
          <div className="card">
            <Loading figure rows={4} />
          </div>
        }
      >
        {(data) => <Reading signal={data} />}
      </QueryView>
      <PageEnd />
    </>
  );
}

function Reading({ signal }: { signal: ConsistencySignalResponse }) {
  const { lang, tr } = useLanguage();
  return (
    <div className="cards">
      <Card title={tr("signal.level")}>
        <div className="grid items-center gap-x-12 gap-y-5 md:grid-cols-[auto_minmax(0,1fr)]">
          <p className="text-5xl leading-tight font-semibold tracking-tight lg:text-6xl">{bandName(signal.band, lang)}</p>
          <BandScale
            current={signal.band}
            bands={LEVELS.map((level) => ({ key: level, label: bandName(level, lang), size: 1 }))}
          />
        </div>
        <p className="mt-5 text-sm text-muted">
          {lang === "bn" ? signal.banner_bn : signal.banner_en}{" "}
          {signal.auc !== null && tr("signal.auc", { auc: formatNumber(signal.auc * 100, lang) })}
        </p>
      </Card>
      <div className="cards lg:grid-cols-[1.35fr_1fr]">
        <Factors signal={signal} />
        {signal.improvements.length > 0 && (
          <Card title={tr("signal.improvements")}>
            <ul className="divide-y divide-rule border-t border-rule">
              {signal.improvements.map((improvement) => (
                <li key={improvement} className="py-3">
                  {improvement}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

/** Bars to the right raised the level, bars to the left lowered it; the longer, the more it counted. */
function Factors({ signal }: { signal: ConsistencySignalResponse }) {
  const { tr } = useLanguage();
  const strongest = Math.max(...signal.factors.map((factor) => factor.magnitude), Number.EPSILON);
  const cashRaisedIt = signal.factors.some(
    (factor) => factor.direction === "improves" && factor.feature.startsWith("cash_out"),
  );
  return (
    <Card title={tr("signal.factors")} note={tr("signal.factorsNote")}>
      <ul className="divide-y divide-rule border-t border-rule">
        {signal.factors.map((factor) => {
          const raised = factor.direction === "improves";
          return (
            <li key={factor.feature} className="grid items-center gap-x-6 gap-y-2 py-3 sm:grid-cols-2">
              <span>
                <span className="block font-medium first-letter:uppercase">{factor.plain_language}</span>
                <span className="text-sm text-muted">{tr(raised ? "signal.improves" : "signal.weakens")}</span>
              </span>
              <span aria-hidden="true" className="relative h-5">
                <span className="absolute inset-y-[-4px] left-1/2 w-px bg-edge" />
                <span
                  className={`absolute inset-y-0 ${raised ? "left-1/2 rounded-r-[4px] bg-accent" : "right-1/2 rounded-l-[4px] bg-hue-2"}`}
                  style={{ width: `${(factor.magnitude / strongest) * 50}%` }}
                />
              </span>
            </li>
          );
        })}
      </ul>
      {cashRaisedIt && <p className="mt-1 text-sm text-muted">{tr("signal.cashCaveat")}</p>}
    </Card>
  );
}
