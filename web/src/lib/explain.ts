/** Turn the codes and numbers behind a result into sentences in the reader's language. */

import type { AnomalyItem, ForecastResponse, SavingsPlanResponse, TradeOffOption } from "./api-types";
import { formatBDT, formatDigits, formatNumber, type Lang, translate } from "./i18n";

export function forecastOutlook(forecast: ForecastResponse, lang: Lang): string {
  const net = forecast.provenance.params.window_net_bdt ?? 0;
  return translate(lang, net < 0 ? "explain.forecastLoss" : "explain.forecast", {
    days: formatNumber(forecast.horizon_days, lang),
    net: formatBDT(Math.abs(net), lang),
  });
}

export function planBasis({ provenance }: SavingsPlanResponse, lang: Lang): string {
  if (provenance.code === "partial_month") return translate(lang, "plan.assumption.partial");
  return translate(lang, "plan.assumption.months", { months: formatNumber(provenance.params.months ?? 0, lang) });
}

export function forecastAssumptions({ provenance }: ForecastResponse, lang: Lang): string[] {
  const { code, params } = provenance;
  const lines: string[] = [];
  if (code === "model") lines.push(translate(lang, "explain.model"));
  else if (code === "anchor_flows") lines.push(translate(lang, "explain.anchor_flows"));
  else if (code === "rule") lines.push(translate(lang, "explain.rule"));
  else if (code === "anchor_level") {
    lines.push(
      translate(lang, "explain.anchor_level", {
        windows: formatNumber(params.windows ?? 0, lang),
        model: formatBDT(params.model_miss_bdt ?? 0, lang),
        own: formatBDT(params.own_average_miss_bdt ?? 0, lang),
      }),
    );
  }
  if (params.buffer_days !== undefined) {
    lines.push(translate(lang, "explain.buffer", { days: formatNumber(params.buffer_days, lang) }));
  }
  return lines;
}

/** A target rounded down, so the amount we show is one the plan can really reach. */
export function reachableTarget(option: TradeOffOption): number | null {
  if (option.target_bdt === null) return null;
  return option.code === "reduce_to" ? Math.floor(option.target_bdt / 100) * 100 : option.target_bdt;
}

export function tradeOffText(option: TradeOffOption, lang: Lang): string {
  const gap = formatBDT(Math.ceil(option.monthly_effect_bdt ?? 0), lang);
  const goal = formatBDT(reachableTarget(option) ?? 0, lang);
  const months = formatNumber(option.months ?? 0, lang);
  switch (option.code) {
    case "no_room":
      return translate(lang, `plan.option.no_room.${option.kind}`, { gap });
    case "fits":
      return translate(lang, "plan.option.fits");
    case "reduce_to":
      return translate(lang, "plan.option.reduce_to", { months, goal });
    case "extend_to":
      return translate(lang, "plan.option.extend_to", { months, goal });
    case "free_up":
      return translate(lang, "plan.option.free_up", { gap });
  }
}

export function anomalyReason({ reason_code, reason_params }: AnomalyItem, lang: Lang): string {
  const money = (key: string) => formatBDT(Number(reason_params[key] ?? 0), lang);
  return translate(lang, `reason.${reason_code}`, {
    cap: money("cap_bdt"),
    amount: money("amount_bdt"),
    minutes: formatNumber(Number(reason_params.minutes ?? 0), lang),
    ratio: formatNumber(Number(reason_params.ratio ?? 0), lang, 1),
    clock: formatDigits(String(reason_params.clock ?? ""), lang),
  });
}
