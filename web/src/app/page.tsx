"use client";

import Link from "next/link";
import AskBox from "@/components/AskBox";
import Feedback from "@/components/Feedback";
import { useLanguage } from "@/components/Language";
import SafeToSpend from "@/components/SafeToSpend";
import SavedGoal from "@/components/SavedGoal";
import { Ledger, LedgerRow, NotADecision, QueryView, Section } from "@/components/ui";
import { fetchForecast, fetchIdentity, fetchOverview } from "@/lib/api";
import type { OverviewResponse } from "@/lib/api-types";
import { useDeviceEntry } from "@/lib/device-store";
import { savedGoalEntry } from "@/lib/goal";
import { formatBDT, formatDate, formatNumber } from "@/lib/i18n";
import { useQuery } from "@/lib/use-query";

export default function HomePage() {
  const { lang, tr } = useLanguage();
  const identity = useQuery("identity", fetchIdentity);
  const overview = useQuery("overview", fetchOverview);
  const forecast = useQuery("forecast", fetchForecast);
  const [goal] = useDeviceEntry(savedGoalEntry);
  const name = identity.data && (lang === "bn" ? identity.data.name_bn : identity.data.name_en);

  return (
    <>
      <header className="mb-6">
        <h1 className="text-xl md:text-2xl">{name ? tr("home.title", { name }) : tr("home.titleNoName")}</h1>
        {overview.data && (
          <p className="text-sm text-muted">{tr("home.asOf", { date: formatDate(overview.data.until, lang) })}</p>
        )}
      </header>

      <QueryView query={forecast}>
        {(data) => (
          <div className="pb-7">
            <SafeToSpend forecast={data} />
            <Link href="/forecast" className="btn btn-primary mt-5">
              {tr("home.seeForecast")}
            </Link>
          </div>
        )}
      </QueryView>

      <Section title={tr("ask.title")}>
        <AskBox />
      </Section>

      <Section title={tr("home.ledger", { count: formatNumber(overview.data?.window_days ?? 30, lang) })}>
        <QueryView query={overview}>{(data) => <RecentLedger overview={data} />}</QueryView>
      </Section>

      <Section title={tr("home.goalTitle")}>
        {goal ? (
          <>
            <SavedGoal goal={goal} compact />
            <Link href="/plan" className="btn mt-4">
              {tr("home.goalOpen")}
            </Link>
          </>
        ) : (
          <>
            <p>{tr("home.goalEmpty")}</p>
            <Link href="/plan" className="btn mt-4">
              {tr("home.goalStart")}
            </Link>
          </>
        )}
      </Section>

      <Feedback feature="copilot" />
      <NotADecision />
    </>
  );
}

function RecentLedger({ overview }: { overview: OverviewResponse }) {
  const { lang, tr } = useLanguage();
  return (
    <>
      <Ledger>
        <LedgerRow label={tr("home.moneyIn")} value={formatBDT(overview.inflow_bdt, lang)} />
        <LedgerRow label={tr("home.moneyOut")} value={formatBDT(-overview.outflow_bdt, lang)} />
        <LedgerRow label={tr("home.fees")} value={formatBDT(-overview.fee_bdt, lang)} />
        <LedgerRow total label={tr("home.leftOver")} value={formatBDT(overview.left_over_bdt, lang)} />
        <LedgerRow label={tr("home.balance")} value={formatBDT(overview.balance_bdt, lang)} />
      </Ledger>
      <Link href="/spending" className="btn mt-5">
        {tr("home.seeSpending")}
      </Link>
    </>
  );
}
