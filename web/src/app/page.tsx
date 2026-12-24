"use client";

import Link from "next/link";
import AskBox from "@/components/AskBox";
import { PartsBar } from "@/components/bars";
import Icon from "@/components/icons";
import { useLanguage } from "@/components/Language";
import PageEnd from "@/components/PageEnd";
import SafeToSpend from "@/components/SafeToSpend";
import SavedGoal from "@/components/SavedGoal";
import { Card, Kpi, Kpis, Loading, PageHeader, QueryView } from "@/components/ui";
import { fetchForecast, fetchIdentity, fetchOverview } from "@/lib/api";
import type { ForecastResponse, OverviewResponse } from "@/lib/api-types";
import { useDeviceEntry } from "@/lib/device-store";
import { savedGoalEntry } from "@/lib/goal";
import { formatBDT, formatDate, formatDayMonth, formatNumber } from "@/lib/i18n";
import { incomePartName } from "@/lib/labels";
import { incomeSplit } from "@/lib/money-parts";
import { useQuery } from "@/lib/use-query";

export default function HomePage() {
  const { lang, tr } = useLanguage();
  const identity = useQuery("identity", fetchIdentity);
  const overview = useQuery("overview", fetchOverview);
  const forecast = useQuery("forecast", fetchForecast);
  const [goal] = useDeviceEntry(savedGoalEntry);
  const name = identity.data && (lang === "bn" ? identity.data.name_bn : identity.data.name_en);
  const until = overview.data && formatDate(overview.data.until, lang);

  return (
    <>
      <PageHeader
        title={useHeadline(forecast.data)}
        note={until && (name ? tr("home.asOfNamed", { name, date: until }) : tr("home.asOf", { date: until }))}
      />
      <div className="cards">
        <QueryView
          query={forecast}
          loading={
            <div className="card">
              <Loading figure rows={4} />
            </div>
          }
        >
          {(data) => <SafeToSpend forecast={data} />}
        </QueryView>

        <div className="cards lg:grid-cols-[1.35fr_1fr]">
          <Card title={tr("ask.title")}>
            <AskBox />
          </Card>
          <Card
            title={tr("home.goalTitle")}
            link={goal ? { href: "/plan", label: tr("home.goalOpen") } : undefined}
          >
            {goal ? (
              <SavedGoal goal={goal} compact />
            ) : (
              <>
                <p className="text-muted">{tr("home.goalEmpty")}</p>
                <Link href="/plan" className="btn mt-4">
                  {tr("home.goalStart")}
                  <Icon name="arrow" size={18} />
                </Link>
              </>
            )}
          </Card>
        </div>

        <QueryView
          query={overview}
          loading={
            <div className="card">
              <Loading rows={3} />
            </div>
          }
        >
          {(data) => <RecentMoney overview={data} />}
        </QueryView>
      </div>
      <PageEnd feature="copilot" />
    </>
  );
}

/** The answer to "how am I doing?", in one line. */
function useHeadline(forecast: ForecastResponse | null): string {
  const { lang, tr } = useLanguage();
  const lastDay = forecast?.days.at(-1)?.date;
  if (!forecast?.safe_to_spend || !lastDay) return tr("home.title");
  return tr(forecast.safe_to_spend.amount_bdt > 0 ? "home.titleRoom" : "home.titleTight", {
    date: formatDayMonth(lastDay, lang),
  });
}

function RecentMoney({ overview }: { overview: OverviewResponse }) {
  const { lang, tr } = useLanguage();
  const money = (amount: number) => formatBDT(amount, lang);
  const split = incomeSplit(overview);
  const days = { count: formatNumber(overview.window_days, lang) };
  const overspent = overview.left_over_bdt < 0;
  const title = tr(overspent ? "home.splitSpent" : "home.splitIncome", { amount: money(split.totalBdt) });
  return (
    <div className="cards">
      <Kpis>
        <Kpi label={tr("home.moneyIn")} value={money(overview.inflow_bdt)}>
          {tr("home.lastDays", days)}
        </Kpi>
        <Kpi label={tr("home.moneyOut")} value={money(overview.outflow_bdt)}>
          {tr("home.plusFees", { fees: money(overview.fee_bdt) })}
        </Kpi>
        <Kpi label={tr("home.leftOver")} value={money(overview.left_over_bdt)}>
          {tr(overspent ? "home.leftOverMinus" : "home.leftOverPlus")}
        </Kpi>
      </Kpis>
      <Card title={title} note={tr("home.lastDays", days)} link={{ href: "/spending", label: tr("home.seeSpending") }}>
        <PartsBar
          label={title}
          parts={split.parts.map(({ key, amountBdt }) => ({
            key,
            size: amountBdt,
            label: incomePartName(key, lang),
            value: money(amountBdt),
          }))}
        />
      </Card>
    </div>
  );
}
