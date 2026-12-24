"use client";

import { useEffect } from "react";
import { PartsBar } from "@/components/bars";
import { useLanguage } from "@/components/Language";
import PageEnd from "@/components/PageEnd";
import { Card, FactRow, Facts, Figure, Loading, PageHeader, QueryView } from "@/components/ui";
import { fetchAnomalies, fetchOverview, trackEvent } from "@/lib/api";
import type { AnomalyResponse, FeeSwitchSuggestion, OverviewResponse } from "@/lib/api-types";
import { anomalyReason } from "@/lib/explain";
import { formatBDT, formatDate, formatDayMonth, formatDigits, formatNumber, formatPercent } from "@/lib/i18n";
import { categoryName, channelName, incomePartName } from "@/lib/labels";
import { spendingSplit } from "@/lib/money-parts";
import { useQuery } from "@/lib/use-query";

export default function SpendingPage() {
  const { lang, tr } = useLanguage();
  const overview = useQuery("overview", fetchOverview);
  const review = useQuery("anomalies", fetchAnomalies);
  const biggest = overview.data?.top_categories[0];

  useEffect(() => {
    void trackEvent("anomaly_viewed", { feature: "spending" });
  }, []);

  return (
    <>
      <PageHeader
        title={biggest ? tr("spending.titleBiggest", { category: categoryName(biggest.key, lang) }) : tr("spending.title")}
        note={
          overview.data
            ? tr("spending.subtitle", {
                date: formatDate(overview.data.until, lang),
                count: formatNumber(overview.data.window_days, lang),
              })
            : tr("spending.subtitlePlain")
        }
      />
      <div className="cards">
        <Card title={tr("spending.total")}>
          <QueryView query={overview} loading={<Loading figure rows={2} />}>
            {(data) => <Total overview={data} />}
          </QueryView>
        </Card>
        <div className="cards lg:grid-cols-2">
          <Card title={tr("spending.fees")}>
            <QueryView query={review}>
              {(data) =>
                data.fee_switch && data.fee_switch.cash_out_count > 0 ? (
                  <Fees fees={data.fee_switch} />
                ) : (
                  <p>{tr("spending.noCashOut")}</p>
                )
              }
            </QueryView>
          </Card>
          <Card title={tr("spending.unusual")}>
            <QueryView query={review}>{(data) => <UnusualPayments review={data} />}</QueryView>
          </Card>
        </div>
      </div>
      <PageEnd feature="spending" />
    </>
  );
}

function Total({ overview }: { overview: OverviewResponse }) {
  const { lang, tr } = useLanguage();
  const split = spendingSplit(overview);
  return (
    <>
      <Figure>{formatBDT(split.totalBdt, lang)}</Figure>
      {split.parts.length > 0 && (
        <div className="mt-6 border-t border-rule pt-5">
          <h3 className="mb-4 text-lg">{tr("spending.categories")}</h3>
          <PartsBar
            label={tr("spending.categories")}
            parts={split.parts.map(({ key, amountBdt }) => ({
              key,
              size: amountBdt,
              label: incomePartName(key, lang),
              value: `${formatBDT(amountBdt, lang)} · ${formatPercent((amountBdt / split.totalBdt) * 100, lang)}`,
            }))}
          />
        </div>
      )}
    </>
  );
}

function Fees({ fees }: { fees: FeeSwitchSuggestion }) {
  const { lang, tr } = useLanguage();
  const money = (amount: number) => formatBDT(amount, lang);
  const qrCount = fees.bangla_qr_eligible_count ?? 0;
  return (
    <>
      <p className="text-4xl font-semibold tracking-tight">{money(fees.potential_saving_bdt)}</p>
      <p className="mt-1 mb-4 text-muted">
        {tr("spending.feeSavingNote", { channel: channelName(fees.alternative_channel_key, lang) })}
      </p>
      <Facts>
        <FactRow label={tr("spending.feePaid")} value={money(fees.fee_paid_bdt)} />
        <FactRow
          label={tr("spending.feeAlternative", { channel: channelName(fees.alternative_channel_key, lang) })}
          value={money(fees.alternative_fee_bdt)}
        />
        <FactRow
          label={tr("spending.feeRealistic", { range: formatDigits(fees.adoption_range, lang) })}
          value={`${money(fees.assumed_saving_low_bdt)} – ${money(fees.assumed_saving_high_bdt)}`}
        />
      </Facts>
      <p className="mt-3 text-sm text-muted">
        {tr("spending.feeLine", {
          count: formatNumber(fees.cash_out_count, lang),
          volume: money(fees.cash_out_volume_bdt),
          rate: formatNumber(fees.cash_out_rate_pct, lang, 2),
        })}{" "}
        {tr("spending.feeAssumed")}
      </p>
      <p className="mt-4">
        {tr("spending.qr")}{" "}
        {qrCount > 0 &&
          tr("spending.qrEligible", {
            count: formatNumber(qrCount, lang),
            volume: money(fees.bangla_qr_eligible_volume_bdt ?? 0),
            cap: money(fees.bangla_qr_cap_bdt ?? 0),
          })}
      </p>
    </>
  );
}

function UnusualPayments({ review }: { review: AnomalyResponse }) {
  const { lang, tr } = useLanguage();
  const count = formatNumber(review.reviewed_count, lang);
  return (
    <>
      <p>
        {review.flagged_count === 0
          ? tr("spending.unusualNone", { count })
          : tr("spending.unusualSome", { count, flagged: formatNumber(review.flagged_count, lang) })}
      </p>
      {review.items.length > 0 && (
        <ul className="mt-4 divide-y divide-rule border-y border-rule">
          {review.items.map((item) => (
            <li key={item.transaction_id} className="py-3">
              <div className="flex justify-between gap-4 font-semibold">
                <span>{channelName(item.channel_key, lang)}</span>
                <span>{formatBDT(item.amount_bdt, lang)}</span>
              </div>
              <p className="text-sm text-muted">
                {formatDayMonth(item.timestamp, lang)}. {anomalyReason(item, lang)}
                {item.suggested_action === "switch" &&
                  item.suggested_channel_key &&
                  ` ${tr("spending.switchTo", { channel: channelName(item.suggested_channel_key, lang) })}`}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm text-muted">{tr("spending.unusualNote")}</p>
    </>
  );
}
