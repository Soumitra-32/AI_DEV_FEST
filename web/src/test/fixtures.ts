/** Real answers from the API for the demo user, trimmed. The types check them against the client's contract. */

import type {
  AnomalyResponse,
  ConsistencySignalResponse,
  ExplainResponse,
  ForecastResponse,
  GoalTemplatesResponse,
  HealthCoachResponse,
  HealthResponse,
  IdentityResponse,
  MetricsResponse,
  OverviewResponse,
  SavingsPlanResponse,
  TipsResponse,
} from "@/lib/api-types";

export const health: HealthResponse = {
  status: "ok",
  version: "0.7.0",
  database: {
    available: true,
    users: 501,
    transactions: 176416,
    generated_at: "2026-10-01T18:23:17+00:00"
  },
  features: {
    forecast: true,
    savings_plan: true,
    anomalies: true,
    signal: true,
    metrics: true,
    health_coach: true,
    feedback: true,
    events: true,
    goal_templates: true,
    tips: true,
    llm: false
  },
  checked_at: "2026-12-24T09:51:42.564661Z"
};

export const identity: IdentityResponse = {
  user_id: "rahim",
  name_en: "Rahim",
  name_bn: "রহিম",
  persona: "daily_wage",
  district: "Dhaka",
  income_band: "mid",
  language_pref: "bn",
  cohort: "demo",
  is_demo_user: true
};

export const overview: OverviewResponse = {
  user_id: "rahim",
  window_days: 30,
  until: "2025-06-30",
  transactions: 74,
  inflow_bdt: 42860.0,
  outflow_bdt: 34290.0,
  fee_bdt: 302.09,
  left_over_bdt: 8267.91,
  balance_bdt: 58189.51,
  top_categories: [
    {
      key: "cash_out",
      amount_bdt: 16330.0
    },
    {
      key: "food",
      amount_bdt: 5690.0
    },
    {
      key: "transport",
      amount_bdt: 4320.0
    }
  ]
};

export const tips: TipsResponse = {
  user_id: "rahim",
  tips: [
    {
      id: "cash_out_to_transfer",
      title_en: "Send money by app transfer",
      title_bn: "অ্যাপ ট্রান্সফারে টাকা পাঠান",
      body_en: "Cash-out is the most expensive channel on the rate card. The same money moved by app transfer keeps a measurable part of it.",
      body_bn: "ক্যাশ-আউট এই ফিরে সবচেয়ে বেশি। একই টাকা অ্যাপ ট্রান্সফারে গেলে একটা মাপযোগ্য অংশ আপনারই থাকে।",
      reason_en: "you cash out 5 times a month",
      reason_bn: "মাসে ৫ বার ক্যাশ-আউট করেন"
    },
    {
      id: "merchant_over_cash",
      title_en: "Pay by merchant, not by cash-out",
      title_bn: "ক্যাশ-আউট নয়, মার্চেন্ট পেমেন্টে দিন",
      body_en: "When most of your spending leaves as cash, you pay a fee on money you were already going to spend. A merchant payment usually costs nothing.",
      body_bn: "খরচের বড় অংশ ক্যাশ হয়ে বেরোলে, যে টাকা আপনি খরচই করতেন তার উপর ফি দিতে হয়। মার্চেন্ট পেমেন্টে সাধারণত ফি লাগে না।",
      reason_en: "48.7% of your spending leaves as cash",
      reason_bn: "খরচের ৪৮.৭% ক্যাশ হয়ে বেরোয়"
    },
    {
      id: "plan_big_purchase",
      title_en: "Plan the big cash-outs",
      title_bn: "বড় ক্যাশ-আউটের পরিকল্পনা করুন",
      body_en: "Large cash-outs are usually planned purchases. Moving them to a cheaper channel costs nothing and saves on a big amount.",
      body_bn: "বড় ক্যাশ-আউট সাধারণত পরিকল্পিত কেনাকাটা। সস্তা চ্যানেলে করলে কিছুই লাগে না, বড় টাকায় সঞ্চয় হয়।",
      reason_en: "you cash out ৳18,140 a month on average",
      reason_bn: "মাসে গড়ে ৳১৮,১৪০ ক্যাশ-আউট করেন"
    },
    {
      id: "fee_into_goal",
      title_en: "Move the monthly fee into your goal",
      title_bn: "মাসিক ফি টাকাটা লক্ষ্যে দিন",
      body_en: "What the fee already costs you is the easiest first saving: no new habit, only a different channel.",
      body_bn: "ফিতে যাওয়া মাসিক টাকাই সবচেয়ে সহজ প্রথম সঞ্চয়: নতুন অভ্যাস লাগে না, শুধু অন্য চ্যানেল।",
      reason_en: "fees take 0.7% of your income",
      reason_bn: "আয়ের ০.৭% ফিতে যায়"
    },
    {
      id: "compare_channels",
      title_en: "Compare the channels once",
      title_bn: "একবার চ্যানেলগুলো তুলনা করুন",
      body_en: "Knowing which channel is cheapest is worth more than any single saved fee.",
      body_bn: "কোন চ্যানেল সবচেয়ে সস্তা, তা জানা একটি ফি বাঁচানোর চেয়েও বেশি মূল্যবান।",
      reason_en: "48.7% of your spending leaves as cash",
      reason_bn: "খরচের ৪৮.৭% ক্যাশ হয়ে বেরোয়"
    },
    {
      id: "save_the_dip",
      title_en: "Save the month-end dip",
      title_bn: "মাস শেষের চাপটা সঞ্চয়ে বদলান",
      body_en: "The dip at month end is the cheapest saving you will ever find.",
      body_bn: "মাস শেষের নামাটাই আপনার সবচেয়ে সস্তা সঞ্চয়।",
      reason_en: "you spend 1.8x as much at month end",
      reason_bn: "মাস শেষে খরচ ১.৮ গুণ হয়"
    }
  ]
};

export const forecast: ForecastResponse = {
  user_id: "rahim",
  horizon_days: 14,
  generated_at: "2026-12-24T09:51:57.601317Z",
  generated_from: "2025-06-30",
  net_source: "anchor",
  days: [
    {
      date: "2025-07-01",
      predicted_inflow_bdt: 1513.63,
      predicted_outflow_bdt: 1128.3,
      predicted_fee_bdt: 9.17,
      predicted_net_bdt: 376.16,
      predicted_balance_bdt: 58565.67,
      balance_low_bdt: 56295.07,
      balance_high_bdt: 60071.74,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-02",
      predicted_inflow_bdt: 1413.85,
      predicted_outflow_bdt: 1032.36,
      predicted_fee_bdt: 8.39,
      predicted_net_bdt: 373.1,
      predicted_balance_bdt: 58938.77,
      balance_low_bdt: 55838.24,
      balance_high_bdt: 60095.84,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-03",
      predicted_inflow_bdt: 1514.03,
      predicted_outflow_bdt: 1167.85,
      predicted_fee_bdt: 9.49,
      predicted_net_bdt: 336.69,
      predicted_balance_bdt: 59275.46,
      balance_low_bdt: 55668.96,
      balance_high_bdt: 60836.79,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-04",
      predicted_inflow_bdt: 1201.77,
      predicted_outflow_bdt: 937.19,
      predicted_fee_bdt: 7.62,
      predicted_net_bdt: 256.97,
      predicted_balance_bdt: 59532.43,
      balance_low_bdt: 55448.92,
      balance_high_bdt: 61657.92,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-05",
      predicted_inflow_bdt: 1364.83,
      predicted_outflow_bdt: 910.75,
      predicted_fee_bdt: 7.4,
      predicted_net_bdt: 446.68,
      predicted_balance_bdt: 59979.11,
      balance_low_bdt: 55436.65,
      balance_high_bdt: 62379.08,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-06",
      predicted_inflow_bdt: 1565.18,
      predicted_outflow_bdt: 937.85,
      predicted_fee_bdt: 7.62,
      predicted_net_bdt: 619.71,
      predicted_balance_bdt: 60598.82,
      balance_low_bdt: 55706.24,
      balance_high_bdt: 62737.92,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-07",
      predicted_inflow_bdt: 1414.21,
      predicted_outflow_bdt: 1318.21,
      predicted_fee_bdt: 10.71,
      predicted_net_bdt: 85.29,
      predicted_balance_bdt: 60684.11,
      balance_low_bdt: 55882.15,
      balance_high_bdt: 63061.09,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-08",
      predicted_inflow_bdt: 1513.63,
      predicted_outflow_bdt: 1128.3,
      predicted_fee_bdt: 9.17,
      predicted_net_bdt: 376.16,
      predicted_balance_bdt: 61060.27,
      balance_low_bdt: 55927.09,
      balance_high_bdt: 63465.24,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-09",
      predicted_inflow_bdt: 1413.85,
      predicted_outflow_bdt: 1032.36,
      predicted_fee_bdt: 8.39,
      predicted_net_bdt: 373.1,
      predicted_balance_bdt: 61433.37,
      balance_low_bdt: 55940.87,
      balance_high_bdt: 63755.55,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-10",
      predicted_inflow_bdt: 1514.03,
      predicted_outflow_bdt: 1167.85,
      predicted_fee_bdt: 9.49,
      predicted_net_bdt: 336.69,
      predicted_balance_bdt: 61770.06,
      balance_low_bdt: 55974.81,
      balance_high_bdt: 64274.9,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-11",
      predicted_inflow_bdt: 1201.77,
      predicted_outflow_bdt: 937.19,
      predicted_fee_bdt: 7.62,
      predicted_net_bdt: 256.97,
      predicted_balance_bdt: 62027.03,
      balance_low_bdt: 56133.36,
      balance_high_bdt: 64836.07,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-12",
      predicted_inflow_bdt: 1364.83,
      predicted_outflow_bdt: 910.75,
      predicted_fee_bdt: 7.4,
      predicted_net_bdt: 446.68,
      predicted_balance_bdt: 62473.71,
      balance_low_bdt: 56234.7,
      balance_high_bdt: 65298.29,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-13",
      predicted_inflow_bdt: 1565.18,
      predicted_outflow_bdt: 937.85,
      predicted_fee_bdt: 7.62,
      predicted_net_bdt: 619.71,
      predicted_balance_bdt: 63093.42,
      balance_low_bdt: 56299.57,
      balance_high_bdt: 65682.4,
      is_pressure_day: false,
      pressure_reason: null
    },
    {
      date: "2025-07-14",
      predicted_inflow_bdt: 1414.21,
      predicted_outflow_bdt: 1318.21,
      predicted_fee_bdt: 10.71,
      predicted_net_bdt: 85.29,
      predicted_balance_bdt: 63178.71,
      balance_low_bdt: 56398.51,
      balance_high_bdt: 66227.82,
      is_pressure_day: false,
      pressure_reason: null
    }
  ],
  pressure_days: [],
  opening_balance_bdt: 58189.51,
  safety_buffer_bdt: 3185.36,
  safe_to_spend: {
    amount_bdt: 51285.3,
    lowest_balance_bdt: 54470.66,
    lowest_date: "2025-07-05",
    safety_buffer_bdt: 3185.36,
    horizon_days: 14,
    basis: "range"
  },
  range: {
    target_coverage_pct: 80.0,
    measured_coverage_pct: 80.6,
    floor_held_pct: 89.4,
    test_users: 75
  },
  month_end_lift_pct: 33.0,
  drivers: [
    {
      feature: "mtd_cash_out_count",
      direction: "decreases",
      impact_bdt: 159.36,
      detail: "number of cash-outs this month (5) pulls down next spending by about ৳159"
    },
    {
      feature: "balance_end_bdt",
      direction: "increases",
      impact_bdt: 141.08,
      detail: "current wallet balance (58,190) pushes up next spending by about ৳141"
    },
    {
      feature: "mtd_inflow",
      direction: "increases",
      impact_bdt: 92.66,
      detail: "income so far this month (42,860) pushes up next spending by about ৳93"
    }
  ],
  metrics: {
    model_name: "lightgbm_14d_mean",
    mae_bdt: 2728.45,
    rmse_bdt: 3863.27,
    baseline_name: "trailing_average",
    baseline_mae_bdt: 6378.28,
    improvement_pct: 57.2
  },
  provenance: {
    prediction: "Next 14 days from 2025-07-01: net about 4,989 taka after fees.",
    assumption: "Level from your own trailing-28-day average (anchor fallback): on your last 8 two-week stretches the model missed by 5,566 taka against 180 for your own average.",
    explanation: "No pressure day in this window — the wallet stays above the buffer.",
    source: "model",
    code: "anchor_level",
    params: {
      windows: 8.0,
      model_miss_bdt: 5566.34,
      own_average_miss_bdt: 179.71,
      horizon_days: 14.0,
      window_net_bdt: 4989.2,
      buffer_days: 3.0,
      pressure_days: 0.0
    }
  }
};

export const plan: SavingsPlanResponse = {
  user_id: "rahim",
  goal_bdt: 30000.0,
  months: 6,
  feasible: true,
  required_monthly_bdt: 5000.0,
  forecasted_surplus_bdt: 9130.51,
  safety_buffer_bdt: 3783.0,
  buffer_monthly_bdt: 630.5,
  feasible_monthly_bdt: 8500.01,
  trade_offs: [
    {
      kind: "smaller_goal",
      code: "fits",
      action: "reduce",
      months: 6,
      target_bdt: 30000.0,
      monthly_amount_bdt: 8500.01,
      monthly_effect_bdt: null
    },
    {
      kind: "longer_time",
      code: "fits",
      action: "delay",
      months: 6,
      target_bdt: 30000.0,
      monthly_amount_bdt: 8500.01,
      monthly_effect_bdt: null
    },
    {
      kind: "spending_lever",
      code: "fits",
      action: "switch",
      months: null,
      target_bdt: null,
      monthly_amount_bdt: 8500.01,
      monthly_effect_bdt: null
    }
  ],
  do_nothing: {
    estimated_cost_bdt: 1976.91,
    horizon_months: 6
  },
  pressure_days: [],
  provenance: {
    prediction: "Feasible: 30,000 in 6 months needs 5,000/month; you can keep about 8,500/month while building the buffer.",
    assumption: "Monthly surplus is the middle one of 6 full month(s) of history; the buffer is 3 days of typical spending, set aside once over the plan.",
    explanation: "A normal month covers the goal and its share of the safety buffer.",
    source: "rule",
    code: "full_months",
    params: {
      months: 6.0,
      buffer_days: 3.0
    }
  }
};

export const planTooBig: SavingsPlanResponse = {
  user_id: "rahim",
  goal_bdt: 90000.0,
  months: 6,
  feasible: false,
  required_monthly_bdt: 15000.0,
  forecasted_surplus_bdt: 9130.51,
  safety_buffer_bdt: 3783.0,
  buffer_monthly_bdt: 630.5,
  feasible_monthly_bdt: 8500.01,
  trade_offs: [
    {
      kind: "smaller_goal",
      code: "reduce_to",
      action: "reduce",
      months: 6,
      target_bdt: 51000.09,
      monthly_amount_bdt: 8500.01,
      monthly_effect_bdt: null
    },
    {
      kind: "longer_time",
      code: "extend_to",
      action: "delay",
      months: 11,
      target_bdt: 90000.0,
      monthly_amount_bdt: 8786.61,
      monthly_effect_bdt: null
    },
    {
      kind: "spending_lever",
      code: "free_up",
      action: "switch",
      months: null,
      target_bdt: null,
      monthly_amount_bdt: 8500.01,
      monthly_effect_bdt: 6499.99
    }
  ],
  do_nothing: {
    estimated_cost_bdt: 1976.91,
    horizon_months: 6
  },
  pressure_days: [],
  provenance: {
    prediction: "Not feasible as stated: 90,000 in 6 months needs 15,000/month; you can keep about 8,500/month while building the buffer.",
    assumption: "Monthly surplus is the middle one of 6 full month(s) of history; the buffer is 3 days of typical spending, set aside once over the plan.",
    explanation: "Pick a trade-off below, or free up monthly cash to close the gap.",
    source: "rule",
    code: "full_months",
    params: {
      months: 6.0,
      buffer_days: 3.0
    }
  }
};

export const anomalies: AnomalyResponse = {
  user_id: "rahim",
  window_days: 30,
  items: [],
  flagged_count: 0,
  reviewed_count: 48,
  fee_switch: {
    cash_out_count: 5,
    cash_out_volume_bdt: 16330.0,
    cash_out_rate_pct: 1.85,
    fee_paid_bdt: 302.11,
    window_days: 30,
    alternative_channel_key: "app_transfer",
    alternative_fee_bdt: 0.0,
    potential_saving_bdt: 302.11,
    adoption_range: "20%-50%",
    assumed_saving_low_bdt: 60.42,
    assumed_saving_high_bdt: 151.06,
    bangla_qr_eligible_count: 0,
    bangla_qr_eligible_volume_bdt: 0.0,
    bangla_qr_cap_bdt: 2000.0
  },
  provenance: {
    prediction: "No payment of your last 30 days stands out against your own history.",
    assumption: "Unusual means far from your own recent pattern — the amount, the hour, and the gap since your previous payment — not a fixed taka amount. The fee figures use the simulated rate card.",
    explanation: "Nothing in this window stands out against your own recent pattern. 5 cash-out(s) cost 302 taka in the window; switching to app transfer would cost 0, a potential saving of 302 taka.",
    source: "model",
    code: "none_flagged",
    params: {
      flagged: 0.0,
      reviewed: 48.0,
      window_days: 30.0
    }
  }
};

export const signal: ConsistencySignalResponse = {
  user_id: "rahim",
  band: "Strong",
  factors: [
    {
      feature: "cash_out_share_of_outflow",
      direction: "improves",
      magnitude: 0.8001,
      plain_language: "48.7% of spending leaves as cash"
    },
    {
      feature: "income_mean_bdt",
      direction: "weakens",
      magnitude: 0.5892,
      plain_language: "average monthly income"
    },
    {
      feature: "cash_out_volume_per_month_bdt",
      direction: "improves",
      magnitude: 0.558,
      plain_language: "cash-out volume"
    }
  ],
  improvements: [
    "This is the moment to set a larger goal",
    "Grow the buffer to cover a full month of spending"
  ],
  not_a_decision: true,
  banner_en: "This is not a loan eligibility decision.",
  banner_bn: "এটি ঋণ পাওয়ার সিদ্ধান্ত নয়।",
  auc: 0.7864,
  provenance: {
    prediction: "Your recent behaviour sits in the Strong band over the next couple of months.",
    assumption: "Based only on the transactions you can see, and on a label built from this simulated ledger.",
    explanation: "This is a reading of your habits, not a judgement about you, and it is not used for any lending decision.",
    source: "model",
    code: null,
    params: {}
  }
};

export const signalInBangla: ConsistencySignalResponse = {
  user_id: "rahim",
  band: "Strong",
  factors: [
    {
      feature: "cash_out_share_of_outflow",
      direction: "improves",
      magnitude: 0.8001,
      plain_language: "খরচের ৪৮.৭% ক্যাশ হিসেবে বেরিয়ে যায়"
    },
    {
      feature: "income_mean_bdt",
      direction: "weakens",
      magnitude: 0.5892,
      plain_language: "গড় মাসিক আয়"
    },
    {
      feature: "cash_out_volume_per_month_bdt",
      direction: "improves",
      magnitude: 0.558,
      plain_language: "ক্যাশ-আউটের পরিমাণ"
    }
  ],
  improvements: [
    "এখন একটু বড় লক্ষ্য ঠিক করার সময়",
    "বাফারটা আরও এক মাসের খরচের সমান করুন"
  ],
  not_a_decision: true,
  banner_en: "This is not a loan eligibility decision.",
  banner_bn: "এটি ঋণ পাওয়ার সিদ্ধান্ত নয়।",
  auc: 0.7864,
  provenance: {
    prediction: "Your recent behaviour sits in the Strong band over the next couple of months.",
    assumption: "Based only on the transactions you can see, and on a label built from this simulated ledger.",
    explanation: "This is a reading of your habits, not a judgement about you, and it is not used for any lending decision.",
    source: "model",
    code: null,
    params: {}
  }
};

export const healthCoach: HealthCoachResponse = {
  user_id: "rahim",
  score: 73,
  score_max: 100,
  band: "Steady",
  band_bn: "স্থিতিশীল",
  summary_bn: "আপনার অর্থনৈতিক স্বাস্থ্য স্কোর ৭৩/১০০ — স্থিতিশীল। আপনার অর্থনৈতিক অভ্যাস এখন স্থিতিশীল। সবচেয়ে ভালো দিক: ঘাটতিমুক্ত দিন। উন্নতির জায়গা: ক্যাশ নির্ভরতা।",
  summary_en: "Your financial health score is 73/100 (Steady). Your money habits are steady right now. Strongest habit: Shortfall-free days. Most room to improve: Cash dependency.",
  factors: [
    {
      key: "fee_burden",
      label_en: "Fees",
      label_bn: "ফি",
      points: 12.8,
      max_points: 20.0,
      share: 0.64,
      detail_en: "0.72% of income goes to fees",
      detail_bn: "আয়ের ০.৭২% ফিতে যায়"
    },
    {
      key: "cash_dependency",
      label_en: "Cash dependency",
      label_bn: "ক্যাশ নির্ভরতা",
      points: 0.5,
      max_points: 20.0,
      share: 0.025,
      detail_en: "48.7% of spending leaves as cash",
      detail_bn: "খরচের ৪৮.৭% ক্যাশ হিসেবে বেরিয়ে যায়"
    },
    {
      key: "income_regularity",
      label_en: "Income regularity",
      label_bn: "আয়ের নিয়মিততা",
      points: 20.0,
      max_points: 20.0,
      share: 1.0,
      detail_en: "Monthly income moves about 13% around its average, with 27 income days a month",
      detail_bn: "মাসিক আয় গড়ের চেয়ে প্রায় ১৩% ওঠানামা করে, মাসে আয়ের দিন ২৭টি"
    },
    {
      key: "balance_cushion",
      label_en: "Balance cushion",
      label_bn: "ব্যালেন্সের সুরক্ষা",
      points: 20.0,
      max_points: 20.0,
      share: 1.0,
      detail_en: "Average balance is 68.6% of a month's income",
      detail_bn: "গড় ব্যালেন্স মাসিক আয়ের ৬৮.৬%"
    },
    {
      key: "shortfall_freedom",
      label_en: "Shortfall-free days",
      label_bn: "ঘাটতিমুক্ত দিন",
      points: 20.0,
      max_points: 20.0,
      share: 1.0,
      detail_en: "No days below what you need",
      detail_bn: "কোনো দিন ব্যালেন্স ঘাটতি ছিল না"
    }
  ],
  banner_bn: "এটি ক্রেডিট স্কোর বা ঋণের সিদ্ধান্ত নয়।",
  banner_en: "This is a coaching reading, not a credit score or a lending decision.",
  provenance: {
    prediction: "Your financial health score is 73/100 (Steady). Your money habits are steady right now. Strongest habit: Shortfall-free days. Most room to improve: Cash dependency.",
    assumption: "Each of the five behaviours is scored against a documented best and worst value over the observed history; a missing input counts zero.",
    explanation: "This is a coaching reading of behaviour, not a credit score and not a lending decision.",
    source: "rule",
    code: null,
    params: {}
  }
};

export const goalTemplates: GoalTemplatesResponse = {
  user_id: "rahim",
  templates: [
    {
      key: "education",
      label_en: "Education",
      label_bn: "শিক্ষা",
      description_en: "Tuition, admission and exam fees usually arrive in one lump, so the target is set to cover a term.",
      description_bn: "টিউশন, ভর্তি ও পরীক্ষার ফি সাধারণত একসাথে আসে, তাই লক্ষ্যটি এক টার্ম কভার করার মতো ধরা হয়।",
      default_months: 6,
      suggested_goal_bdt: 140000.0
    },
    {
      key: "emergency_fund",
      label_en: "Emergency fund",
      label_bn: "আপদকালীন তহবিল",
      description_en: "Three months of spending held aside is what turns one bad week into an inconvenience instead of a debt.",
      description_bn: "তিন মাসের খরচ আলাদা রাখলে খারাপ একটা সপ্তাহ ঋণ না হয়ে শুধু একটা অসুবিধা হয়ে থাকে।",
      default_months: 12,
      suggested_goal_bdt: 140000.0
    },
    {
      key: "travel",
      label_en: "Travel",
      label_bn: "ভ্রমণ",
      description_en: "A trip is a short, lumpy goal: the amount is smaller, but it wants a fixed travel window rather than an open horizon.",
      description_bn: "ভ্রমণ একটি ছোট, এককালীন লক্ষ্য: টাকা কম লাগে, কিন্তু খোলা সময়সীমার বদলে নির্দিষ্ট তারিখ লাগে।",
      default_months: 6,
      suggested_goal_bdt: 70000.0
    },
    {
      key: "device",
      label_en: "Device",
      label_bn: "ডিভাইস",
      description_en: "A phone or a laptop is a replacement you can usually time, which makes it the easiest goal to spread over a few months.",
      description_bn: "ফোন বা ল্যাপটপ সাধারণত সময় দেখে কেনা যায়, তাই কয়েক মাসে ভাগ করা সবচেয়ে সহজ লক্ষ্য।",
      default_months: 4,
      suggested_goal_bdt: 37500.0
    },
    {
      key: "family",
      label_en: "Family",
      label_bn: "পরিবার",
      description_en: "Support for family — a wedding, a medical bill, a house repair — is planned around a known event, so the horizon matters as much as the amount.",
      description_bn: "পরিবারের জন্য খরচ — বিয়ে, চিকিৎসা, ঘর মেরামত — নির্দিষ্ট অনুষ্ঠানকে কেন্দ্র করে হয়, তাই সময়সীমা টাকার মতোই জরুরি।",
      default_months: 9,
      suggested_goal_bdt: 93000.0
    }
  ]
};

export const metrics: MetricsResponse = {
  generated_at: "2026-12-24T09:51:24.216529Z",
  forecast: [
    {
      model_name: "lightgbm_14d_mean",
      metric: "mae_bdt",
      flow: "inflow",
      value: 2447.13,
      baseline_name: "trailing_average",
      baseline_value: 9878.65,
      improvement_pct: 75.2
    },
    {
      model_name: "lightgbm_14d_mean",
      metric: "rmse_bdt",
      flow: "inflow",
      value: 5433.92,
      baseline_name: "trailing_average",
      baseline_value: 21755.49,
      improvement_pct: 75.0
    },
    {
      model_name: "lightgbm_14d_mean",
      metric: "mae_bdt",
      flow: "outflow",
      value: 2728.45,
      baseline_name: "trailing_average",
      baseline_value: 6378.28,
      improvement_pct: 57.2
    },
    {
      model_name: "lightgbm_14d_mean",
      metric: "rmse_bdt",
      flow: "outflow",
      value: 3863.27,
      baseline_name: "trailing_average",
      baseline_value: 9193.5,
      improvement_pct: 58.0
    },
    {
      model_name: "lightgbm_14d_mean",
      metric: "mae_bdt",
      flow: "net",
      value: 3427.01,
      baseline_name: "trailing_average",
      baseline_value: 13418.24,
      improvement_pct: 74.5
    },
    {
      model_name: "lightgbm_14d_mean",
      metric: "rmse_bdt",
      flow: "net",
      value: 6360.71,
      baseline_name: "trailing_average",
      baseline_value: 23152.05,
      improvement_pct: 72.5
    }
  ],
  anomaly: [
    {
      model_name: "payment_rarity",
      metric: "precision",
      flow: null,
      value: 26.72,
      baseline_name: "fixed_threshold",
      baseline_value: 7.85,
      improvement_pct: null
    },
    {
      model_name: "payment_rarity",
      metric: "recall",
      flow: null,
      value: 55.49,
      baseline_name: "fixed_threshold",
      baseline_value: 16.9,
      improvement_pct: 228.34
    },
    {
      model_name: "payment_rarity",
      metric: "f1",
      flow: null,
      value: 36.07,
      baseline_name: "fixed_threshold",
      baseline_value: 10.72,
      improvement_pct: 236.47
    },
    {
      model_name: "payment_rarity",
      metric: "auc",
      flow: null,
      value: 0.8392,
      baseline_name: "fixed_threshold",
      baseline_value: 0.6122,
      improvement_pct: 37.08
    }
  ],
  signal: [
    {
      model_name: "logistic_regression_consistency",
      metric: "auc",
      flow: null,
      value: 0.7864,
      baseline_name: "fee_share_of_income",
      baseline_value: 0.6926,
      improvement_pct: 13.54
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[cash_out_share_of_outflow]",
      flow: null,
      value: 0.7051,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: -0.0331
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[cash_out_volume_per_month_bdt]",
      flow: null,
      value: 0.5153,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.0141
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[spend_mean_bdt]",
      flow: null,
      value: 0.5082,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: -0.0939
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[income_mean_bdt]",
      flow: null,
      value: 0.3968,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: -0.046
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[income_cv]",
      flow: null,
      value: 0.3765,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.0568
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[shortfall_days_per_month]",
      flow: null,
      value: 0.2333,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.0229
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[balance_volatility]",
      flow: null,
      value: 0.1321,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: -0.002
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[month_end_spend_ratio]",
      flow: null,
      value: 0.1266,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: -0.0193
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[cash_out_count_per_month]",
      flow: null,
      value: 0.1154,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.0291
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[income_days_per_month]",
      flow: null,
      value: 0.0985,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: -0.0169
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[balance_mean_bdt]",
      flow: null,
      value: 0.0935,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.0071
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[spend_cv]",
      flow: null,
      value: 0.0708,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.0212
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[weekend_spend_ratio]",
      flow: null,
      value: 0.0076,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.002
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[balance_min_bdt]",
      flow: null,
      value: 0.0046,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: 0.0016
    },
    {
      model_name: "logistic_regression_consistency",
      metric: "shap_mean_abs[fee_share_of_income]",
      flow: null,
      value: 0.0039,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: -0.0
    }
  ],
  fairness: [
    {
      dimension: "income_band",
      group: "mid",
      metric: "error_share_net_pct",
      band: null,
      value: 43.1,
      relative_gap_pct: 149.45,
      beyond_chance: true,
      error_bdt: 1622.51
    },
    {
      dimension: "income_band",
      group: "mid",
      metric: "error_share_inflow_pct",
      band: null,
      value: 22.5,
      relative_gap_pct: 138.53,
      beyond_chance: true,
      error_bdt: null
    },
    {
      dimension: "income_band",
      group: "high",
      metric: "error_share_outflow_pct",
      band: null,
      value: 28.0,
      relative_gap_pct: 116.85,
      beyond_chance: true,
      error_bdt: null
    },
    {
      dimension: "persona",
      group: "salaried",
      metric: "band_share_pct",
      band: "Strong",
      value: 5.2632,
      relative_gap_pct: -82.06,
      beyond_chance: true,
      error_bdt: null
    },
    {
      dimension: "district",
      group: "Sylhet",
      metric: "anomaly_flag_rate_pct",
      band: null,
      value: 3.4386,
      relative_gap_pct: 19.7,
      beyond_chance: false,
      error_bdt: null
    },
    {
      dimension: "persona",
      group: "shopkeeper",
      metric: "anomaly_flag_rate_pct",
      band: null,
      value: 5.0822,
      relative_gap_pct: -14.82,
      beyond_chance: true,
      error_bdt: null
    }
  ],
  fairness_summary: {
    target_gap_pct: 15.0,
    target_met: false,
    rows: 72,
    rows_outside_target: 46,
    rows_beyond_chance: 17,
    worst_gap_pct: 149.45,
    users: 800,
    min_users_per_group: 10,
    excluded_groups: 10
  },
  goal_backtest: {
    users: 75,
    plans: 450,
    reachable: 191,
    recommended: 86,
    reached: 65,
    hit_rate_pct: 75.58,
    naive_recommended: 149,
    naive_reached: 88,
    naive_hit_rate_pct: 59.06
  },
  forecast_range: {
    target_coverage_pct: 80.0,
    coverage_pct: 80.6,
    target_floor_held_pct: 90.0,
    floor_held_pct: 89.4,
    median_width_bdt: 9711.0,
    simple_band_coverage_pct: 80.4,
    simple_band_width_bdt: 16895.0,
    test_users: 75,
    windows: 3525
  },
  impact: [
    {
      model_name: "impact_fee_savings",
      metric: "avg_potential_fee_saving_bdt_per_month",
      flow: null,
      value: 210.06,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_fee_savings",
      metric: "avg_assumed_fee_saving_low_bdt_per_month",
      flow: null,
      value: 42.01,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_fee_savings",
      metric: "avg_assumed_fee_saving_high_bdt_per_month",
      flow: null,
      value: 105.03,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_shortfall_days",
      metric: "observed_shortfall_days_per_month",
      flow: null,
      value: 0.27,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_shortfall_days",
      metric: "plan_shortfall_days_per_month",
      flow: null,
      value: 0.24,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_shortfall_days",
      metric: "avoided_shortfall_days_per_month",
      flow: null,
      value: 0.03,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_goal_hit_rate",
      metric: "ai_hit_rate_pct",
      flow: null,
      value: 75.58,
      baseline_name: "average_month_no_buffer",
      baseline_value: 59.06,
      improvement_pct: 16.52
    },
    {
      model_name: "impact_request_logs",
      metric: "requests",
      flow: null,
      value: 13.0,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_request_logs",
      metric: "error_rate_pct",
      flow: null,
      value: 0.0,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    },
    {
      model_name: "impact_request_logs",
      metric: "avg_duration_ms",
      flow: null,
      value: 1559.69,
      baseline_name: null,
      baseline_value: null,
      improvement_pct: null
    }
  ],
  customer_impact: {
    total_feedback: 0,
    helpful_responses: 0,
    helpful_feedback_rate_pct: null,
    understanding_responses: 0,
    understood_count: 0,
    understanding_rate_pct: null,
    recommendations_shown: 0,
    recommendations_accepted: 0,
    recommendations_rejected: 0,
    actions_completed: 0,
    recommendation_acceptance_rate_pct: null,
    action_completion_rate_pct: null,
    savings_plans_created: 0,
    savings_plans_viewed: 0,
    forecast_views: 0,
    anomaly_views: 0,
    copilot_usage: 0,
    has_data: false
  },
  notes: []
};

export const explain: ExplainResponse = {
  intent: "unknown",
  answer_bn: "আমি শুধু আপনার লেনদেন, ক্যাশ-ফ্লো, সঞ্চয়ের পরিকল্পনা, ফি, নিয়মিততার সিগন্যাল ও টিপস নিয়ে সাহায্য করতে পারি।",
  answer_en: "I can help with your transactions, cash flow, savings plan, fees, your consistency signal and money tips.",
  bullets_bn: [
    "This is not a loan eligibility decision. We never suggest buying anything or taking a loan."
  ],
  bullets_en: [
    "This is not a loan eligibility decision. We never suggest buying anything or taking a loan."
  ],
  source: "template",
  blocked: false,
  provenance: {
    prediction: "Verified guidance calculated directly from your transaction ledger.",
    assumption: "Calculated from your past transactions and verified spending patterns.",
    explanation: "Every figure in this recommendation is derived directly from your personal transaction history.",
    source: "template",
    code: null,
    params: {}
  }
};
