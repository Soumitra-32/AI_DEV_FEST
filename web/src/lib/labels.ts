/** Names for the codes the API sends: channels, categories, people, places, features. */

import type { ConsistencyBand, HealthBand, Lang } from "./api-types";

type Names = Record<string, readonly [bn: string, en: string]>;

const CHANNELS: Names = {
  cash_out: ["ক্যাশ-আউট", "Cash-out"],
  mobile_topup: ["মোবাইল রিচার্জ", "Mobile top-up"],
  merchant_payment: ["দোকানে পেমেন্ট", "Shop payment"],
  bill_payment: ["বিল পেমেন্ট", "Bill payment"],
  send_money: ["টাকা পাঠানো", "Send money"],
  agent_deposit: ["এজেন্টে জমা", "Agent deposit"],
  app_transfer: ["অ্যাপ ট্রান্সফার", "app transfer"],
  bangla_qr: ["বাংলা কিউআর", "Bangla QR"],
};

const CATEGORIES: Names = {
  cash_out: ["ক্যাশ-আউট", "Cash-outs"],
  mobile_topup: ["মোবাইল রিচার্জ", "Mobile top-up"],
  food: ["খাবার", "Food"],
  utilities: ["বিল", "Bills"],
  transport: ["যাতায়াত", "Transport"],
  family_transfer: ["পরিবারকে পাঠানো", "Sent to family"],
  sales: ["বিক্রি", "Sales"],
  remittance: ["রেমিট্যান্স", "Remittance"],
  salary: ["বেতন", "Salary"],
  wage: ["মজুরি", "Wages"],
  gig_payout: ["কাজের আয়", "Gig income"],
};

const PERSONAS: Names = {
  shopkeeper: ["দোকানদার", "Shopkeeper"],
  student: ["শিক্ষার্থী", "Student"],
  remittance_receiver: ["রেমিট্যান্স পান", "Receives remittance"],
  salaried: ["চাকরিজীবী", "Salaried"],
  daily_wage: ["দিনমজুর", "Daily wage earner"],
  gig_rider: ["ডেলিভারি রাইডার", "Delivery rider"],
};

const DISTRICTS: Names = {
  Dhaka: ["ঢাকা", "Dhaka"],
  Chattogram: ["চট্টগ্রাম", "Chattogram"],
  Sylhet: ["সিলেট", "Sylhet"],
  Rajshahi: ["রাজশাহী", "Rajshahi"],
  Khulna: ["খুলনা", "Khulna"],
  Barishal: ["বরিশাল", "Barishal"],
  Rangpur: ["রংপুর", "Rangpur"],
  Mymensingh: ["ময়মনসিংহ", "Mymensingh"],
  Cumilla: ["কুমিল্লা", "Cumilla"],
  "Cox's Bazar": ["কক্সবাজার", "Cox's Bazar"],
};

const INCOME_BANDS: Names = {
  low: ["কম আয়", "Lower income"],
  mid: ["মাঝারি আয়", "Middle income"],
  high: ["বেশি আয়", "Higher income"],
};

const FAIRNESS_METRICS: Names = {
  error_share_inflow_pct: ["আসা টাকার অনুমানে ভুল", "Error in money in"],
  error_share_outflow_pct: ["যাওয়া টাকার অনুমানে ভুল", "Error in money out"],
  error_share_net_pct: ["পার্থক্যের অনুমানে ভুল", "Error in net"],
  anomaly_flag_rate_pct: ["অস্বাভাবিক বলে ধরা", "Payments flagged"],
  band_share_pct: ["ধারাবাহিকতার ধাপে মানুষ", "People at this consistency level"],
};

/** Inputs of the forecast model (backend/ml/explain.py). */
const FORECAST_FEATURES: Names = {
  day_of_month: ["মাসের কত তারিখ", "Day of the month"],
  weekday: ["সপ্তাহের দিন", "Day of the week"],
  is_weekend: ["সাপ্তাহিক ছুটি", "Weekend"],
  is_month_end: ["মাসের শেষ", "Month end"],
  days_to_month_end: ["মাস শেষ হতে বাকি দিন", "Days left in the month"],
  lag_1_net: ["আগের দিনের পার্থক্য", "Net of the day before"],
  lag_2_net: ["২ দিন আগের পার্থক্য", "Net two days before"],
  lag_3_net: ["৩ দিন আগের পার্থক্য", "Net three days before"],
  lag_7_net: ["এক সপ্তাহ আগের পার্থক্য", "Net a week before"],
  lag_14_net: ["দুই সপ্তাহ আগের পার্থক্য", "Net two weeks before"],
  lag_1_outflow: ["আগের দিনের খরচ", "Spending the day before"],
  lag_2_outflow: ["২ দিন আগের খরচ", "Spending two days before"],
  lag_3_outflow: ["৩ দিন আগের খরচ", "Spending three days before"],
  lag_7_outflow: ["এক সপ্তাহ আগের খরচ", "Spending a week before"],
  lag_1_inflow: ["আগের দিনের আয়", "Income the day before"],
  roll_3_inflow: ["শেষ ৩ দিনের আয়", "Income over 3 days"],
  roll_3_outflow: ["শেষ ৩ দিনের খরচ", "Spending over 3 days"],
  roll_3_net: ["শেষ ৩ দিনের পার্থক্য", "Net over 3 days"],
  roll_7_inflow: ["শেষ ৭ দিনের আয়", "Income over 7 days"],
  roll_7_outflow: ["শেষ ৭ দিনের খরচ", "Spending over 7 days"],
  roll_7_net: ["শেষ ৭ দিনের পার্থক্য", "Net over 7 days"],
  roll_14_outflow: ["শেষ ১৪ দিনের খরচ", "Spending over 14 days"],
  roll_14_net: ["শেষ ১৪ দিনের পার্থক্য", "Net over 14 days"],
  roll_28_inflow: ["শেষ ২৮ দিনের আয়", "Income over 28 days"],
  roll_28_outflow: ["শেষ ২৮ দিনের খরচ", "Spending over 28 days"],
  roll_28_net: ["শেষ ২৮ দিনের পার্থক্য", "Net over 28 days"],
  max_7_outflow: ["সপ্তাহের সবচেয়ে বেশি খরচের দিন", "Biggest spending day of the week"],
  shortfall_last_7: ["শেষ ৭ দিনে টাকা কম পড়া", "Short of money in the last 7 days"],
  mtd_inflow: ["এই মাসের আয়", "Income this month"],
  mtd_outflow: ["এই মাসের খরচ", "Spending this month"],
  mtd_cash_out_bdt: ["এই মাসের ক্যাশ-আউট", "Cash-outs this month"],
  mtd_cash_out_count: ["এই মাসে কতবার ক্যাশ-আউট", "Number of cash-outs this month"],
  roll_7_cash_out_bdt: ["শেষ ৭ দিনের ক্যাশ-আউট", "Cash-outs over 7 days"],
  roll_28_cash_out_bdt: ["শেষ ২৮ দিনের ক্যাশ-আউট", "Cash-outs over 28 days"],
  days_since_cash_out: ["শেষ ক্যাশ-আউটের পর কত দিন", "Days since the last cash-out"],
  balance_end_bdt: ["এখনকার ব্যালেন্স", "Current balance"],
  same_dates_last_month_inflow: ["গত মাসের একই তারিখের আয়", "Income on the same dates last month"],
  same_dates_last_month_outflow: ["গত মাসের একই তারিখের খরচ", "Spending on the same dates last month"],
  same_dates_last_month_net: ["গত মাসের একই তারিখের পার্থক্য", "Net on the same dates last month"],
  same_dates_avg_inflow: ["আগের মাসগুলোর একই তারিখের আয়", "Income on the same dates in past months"],
  same_dates_avg_outflow: ["আগের মাসগুলোর একই তারিখের খরচ", "Spending on the same dates in past months"],
  same_dates_avg_net: ["আগের মাসগুলোর একই তারিখের পার্থক্য", "Net on the same dates in past months"],
  four_weeks_ago_inflow: ["চার সপ্তাহ আগের আয়", "Income four weeks ago"],
  four_weeks_ago_outflow: ["চার সপ্তাহ আগের খরচ", "Spending four weeks ago"],
  four_weeks_ago_net: ["চার সপ্তাহ আগের পার্থক্য", "Net four weeks ago"],
  long_run_inflow: ["অনেক দিনের গড় আয়", "Income on a long-run average day"],
  long_run_outflow: ["অনেক দিনের গড় খরচ", "Spending on a long-run average day"],
  long_run_net: ["অনেক দিনের গড় পার্থক্য", "Net on a long-run average day"],
  today_inflow: ["শেষ দিনের আয়", "Income on the latest day"],
  today_outflow: ["শেষ দিনের খরচ", "Spending on the latest day"],
  today_net: ["শেষ দিনের পার্থক্য", "Net on the latest day"],
  days_since_income: ["শেষ আয়ের পর কত দিন", "Days since the last income"],
  income_days_28: ["শেষ ২৮ দিনে আয়ের দিন", "Days with income in the last 28"],
  month_end_days_next_14: ["সামনের দুই সপ্তাহে মাস শেষের দিন", "Month-end days in the next two weeks"],
  month_start_next_14: ["সামনের দুই সপ্তাহে নতুন মাস শুরু", "A new month starting in the next two weeks"],
};

const BANDS: Record<HealthBand | ConsistencyBand, readonly [string, string]> = {
  Fragile: ["দুর্বল", "Fragile"],
  Building: ["গড়ার পথে", "Building"],
  Steady: ["স্থিতিশীল", "Steady"],
  Strong: ["শক্তিশালী", "Strong"],
};

/** An unknown code still reads as words, so a new backend value never blanks a row. */
function named(names: Names) {
  return (code: string, lang: Lang): string => names[code]?.[lang === "bn" ? 0 : 1] ?? code.replaceAll("_", " ");
}

export const channelName = named(CHANNELS);
export const categoryName = named(CATEGORIES);
/** The parts of the income bar: the spending categories, and what happens to the rest. */
export const incomePartName = named({
  ...CATEGORIES,
  rest: ["বাকি সব খরচ", "Other spending"],
  fees: ["ফি", "Fees"],
  left: ["হাতে রইল", "Left over"],
});
export const forecastFeatureName = named(FORECAST_FEATURES);
export const fairnessMetricName = named(FAIRNESS_METRICS);
export const bandName = named(BANDS);
export const personaName = named(PERSONAS);
export const districtName = named(DISTRICTS);

const GROUPS = { persona: personaName, district: districtName, income_band: named(INCOME_BANDS) };

export function groupName(dimension: keyof typeof GROUPS, group: string, lang: Lang): string {
  return GROUPS[dimension](group, lang);
}
