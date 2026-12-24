"use client";

import { useLanguage } from "@/components/Language";
import { NotADecision, PageHeader, QueryView, Section } from "@/components/ui";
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
      <PageHeader title={tr("signal.title")} subtitle={tr("signal.subtitle")} />
      <QueryView query={signal}>{(data) => <Reading signal={data} />}</QueryView>
      <NotADecision />
    </>
  );
}

function Reading({ signal }: { signal: ConsistencySignalResponse }) {
  const { lang, tr } = useLanguage();
  const cashRaisedIt = signal.factors.some(
    (factor) => factor.direction === "improves" && factor.feature.startsWith("cash_out"),
  );
  return (
    <>
      <div className="pb-7">
        <p className="text-sm text-muted">{tr("signal.level")}</p>
        <ol className="mt-2 grid grid-cols-3 gap-2 text-center">
          {LEVELS.map((level) => {
            const current = level === signal.band;
            return (
              <li
                key={level}
                aria-current={current ? "step" : undefined}
                className={`rounded-ledger border px-2 py-3 ${
                  current ? "border-2 border-accent font-semibold text-accent" : "border-rule text-muted"
                }`}
              >
                {bandName(level, lang)}
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-sm text-muted">{lang === "bn" ? signal.banner_bn : signal.banner_en}</p>
      </div>

      <Section title={tr("signal.factors")}>
        <ul className="divide-y divide-rule">
          {signal.factors.map((factor) => (
            <li key={factor.feature} className="flex flex-wrap justify-between gap-x-4 py-2.5">
              <span className="first-letter:uppercase">{factor.plain_language}</span>
              <span className={factor.direction === "improves" ? "text-accent" : "text-alert"}>
                {tr(factor.direction === "improves" ? "signal.improves" : "signal.weakens")}
              </span>
            </li>
          ))}
        </ul>
        {cashRaisedIt && <p className="mt-3 text-sm text-muted">{tr("signal.cashCaveat")}</p>}
      </Section>

      {signal.improvements.length > 0 && (
        <Section title={tr("signal.improvements")}>
          <ul className="list-disc space-y-1.5 pl-5">
            {signal.improvements.map((improvement) => (
              <li key={improvement}>{improvement}</li>
            ))}
          </ul>
        </Section>
      )}

      {signal.auc !== null && (
        <p className="border-t border-rule py-5 text-sm text-muted">
          {tr("signal.auc", { auc: formatNumber(signal.auc * 100, lang) })}
        </p>
      )}
    </>
  );
}
