/** Language lookup and the formatting of numbers, money and dates. */

import type { Lang } from "./api-types";
import { messages, type MessageKey } from "./messages";

export type { Lang, MessageKey };

export const DEFAULT_LANG: Lang = "bn";

export type MessageValues = Record<string, string>;

export function translate(lang: Lang, key: MessageKey, values: MessageValues = {}): string {
  const template: string = messages[key][lang === "bn" ? 0 : 1];
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => values[name] ?? placeholder);
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** Write the digits of `text` the way the language does. */
export function formatDigits(text: string, lang: Lang): string {
  return lang === "en" ? text : text.replace(/[0-9]/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

/** Read an amount typed with Bangla or English digits, commas and a ৳ sign; `NaN` when it is not a number. */
export function parseAmount(text: string): number {
  const plain = text.replace(/[০-৯]/g, (digit) => String(BN_DIGITS.indexOf(digit))).replace(/[৳,\s]/g, "");
  return /^\d+(\.\d+)?$/.test(plain) ? Number(plain) : NaN;
}

export function formatNumber(value: number, lang: Lang, fractionDigits = 0): string {
  return formatDigits(
    value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: fractionDigits }),
    lang,
  );
}

/** ৳3,628 — negative amounts carry a real minus sign in front of the ৳. */
export function formatBDT(value: number, lang: Lang): string {
  const rounded = Math.round(value);
  return `${rounded < 0 ? "−" : ""}৳${formatNumber(Math.abs(rounded), lang)}`;
}

/** ৳60K for chart axes, where the full figure does not fit. */
export function formatCompactBDT(value: number, lang: Lang): string {
  if (Math.abs(value) < 10_000) return formatBDT(value, lang);
  const thousands = `${value < 0 ? "−" : ""}৳${formatNumber(Math.abs(value) / 1000, lang, 1)}`;
  return lang === "bn" ? `${thousands} হাজার` : `${thousands}K`;
}

export function formatPercent(value: number, lang: Lang, fractionDigits = 0): string {
  return `${value < 0 ? "−" : ""}${formatNumber(Math.abs(value), lang, fractionDigits)}%`;
}

const MONTHS: Record<Lang, readonly string[]> = {
  en: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
  bn: [
    "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
    "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
  ],
};

function dateParts(iso: string): { year: string; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return match?.[1] ? { year: match[1], month: Number(match[2]), day: Number(match[3]) } : null;
}

/** "2025-06-30" as "30 June" / "৩০ জুন". */
export function formatDayMonth(iso: string, lang: Lang): string {
  const parts = dateParts(iso);
  const name = parts && MONTHS[lang][parts.month - 1];
  return parts && name ? `${formatDigits(String(parts.day), lang)} ${name}` : iso;
}

/** "2025-06-30" as "30 June 2025" / "৩০ জুন ২০২৫". */
export function formatDate(iso: string, lang: Lang): string {
  const parts = dateParts(iso);
  return parts ? `${formatDayMonth(iso, lang)} ${formatDigits(parts.year, lang)}` : iso;
}

/** "2025-06-30" as "Mon" / "সোম". */
export function formatWeekday(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "short", timeZone: "UTC" }).format(
    new Date(`${iso.slice(0, 10)}T00:00:00Z`),
  );
}
