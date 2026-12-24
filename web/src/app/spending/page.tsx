"use client";

import { useEffect } from "react";
import Feedback from "@/components/Feedback";
import { useLanguage } from "@/components/Language";
import { Ledger, LedgerRow, NotADecision, PageHeader, QueryView, Section } from "@/components/ui";
import { fetchAnomalies, fetchOverview, trackEvent } from "@/lib/api";
import type { AnomalyResponse, FeeSwitchSuggestion, OverviewResponse } from "@/lib/api-types";
import { anomalyReason } from "@/lib/explain";
import { formatBDT, formatDate, formatDayMonth, formatDigits, formatNumber } from "@/lib/i18n";
import { categoryName, channelName } from "@/lib/labels";
import { useQuery } from "@/lib/use-query";

export default function SpendingPage() {
  const { lang, tr } = useLanguage();
  const overview = useQuery("overview", fetchOverview);
  const review = useQuery("anomalies", fetchAnomalies);

  useEffect(() => {
    void trackEvent("anomaly_viewed", { feature: "spending" });
  }, []);

  return (
    <>
      <PageHeader
        title={tr("spending.title")}
        subtitle={
          overview.data
            ? tr("spending.subtitle", {
                date: formatDate(overview.data.until, lang),
                count: formatNumber(overview.data.window_days, lang),
              })
            : tr("spending.subtitlePlain")
        }
      />
      <Section title={tr("spending.categories")}>
        <QueryView query={overview}>{(data) => <Categories overview={data} />}</QueryView>
      </Section>
      <Section title={tr("spending.fees")}>
        <QueryView query={review}>
          {(data) =>
            data.fee_switch && data.fee_switch.cash_out_count > 0 ? (
              <Fees fees={data.fee_switch} />
            ) : (
              <p>{tr("spending.noCashOut")}</p>
            )
          }
        </QueryView>
      </Section>
      <Section title={tr("spending.unusual")}>
        <QueryView query={review}>{(data) => <UnusualPayments review={data} />}</QueryView>
      </Section>
      <Feedback feature="spending" />
      <NotADecision />
    </>
  );
}

function Categories({ overview }: { overview: OverviewResponse }) {
  const { lang, tr } = useLanguage();
  const listed = overview.top_categories.reduce((sum, category) => sum + category.amount_bdt, 0);
  const rest = overview.outflow_bdt - listed;
  return (
    <Ledger>
      {overview.top_categories.map((category) => (
        <LedgerRow
          key={category.key}
          label={categoryName(category.key, lang)}
          value={formatBDT(category.amount_bdt, lang)}
        />
      ))}
      {rest >= 1 && <LedgerRow label={tr("spending.other")} value={formatBDT(rest, lang)} />}
      <LedgerRow total label={tr("spending.total")} value={formatBDT(overview.outflow_bdt, lang)} />
    </Ledger>
  );
}

function Fees({ fees }: { fees: FeeSwitchSuggestion }) {
  const { lang, tr } = useLanguage();
  const money = (amount: number) => formatBDT(amount, lang);
  const qrCount = fees.bangla_qr_eligible_count ?? 0;
  return (
    <>
      <p>
        {tr("spending.feeLine", {
          count: formatNumber(fees.cash_out_count, lang),
          volume: money(fees.cash_out_volume_bdt),
          rate: formatNumber(fees.cash_out_rate_pct, lang, 2),
        })}
      </p>
      <div className="mt-4">
        <Ledger>
          <LedgerRow label={tr("spending.feePaid")} value={money(fees.fee_paid_bdt)} />
          <LedgerRow
            label={tr("spending.feeAlternative", { channel: channelName(fees.alternative_channel_key, lang) })}
            value={money(-fees.alternative_fee_bdt)}
          />
          <LedgerRow total label={tr("spending.feeSaving")} value={money(fees.potential_saving_bdt)} />
        </Ledger>
      </div>
      <p className="mt-4 text-sm text-muted">
        {tr("spending.feeAssumed", {
          range: formatDigits(fees.adoption_range, lang),
          low: money(fees.assumed_saving_low_bdt),
          high: money(fees.assumed_saving_high_bdt),
        })}
      </p>
      <p className="mt-3 text-sm">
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
                <span>
                  {channelName(item.channel_key, lang)}
                  <span className="ml-2 text-sm font-normal text-muted">{formatDayMonth(item.timestamp, lang)}</span>
                </span>
                <span className="tabular">{formatBDT(item.amount_bdt, lang)}</span>
              </div>
              <p className="mt-0.5 text-sm">{anomalyReason(item, lang)}</p>
              {item.suggested_action === "switch" && item.suggested_channel_key && (
                <p className="text-sm text-muted">
                  {tr("spending.switchTo", { channel: channelName(item.suggested_channel_key, lang) })}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm text-muted">{tr("spending.unusualNote")}</p>
    </>
  );
}
