/** Response and request shapes of the FastAPI backend (backend/app/schemas.py). */

export type Lang = "bn" | "en";

export interface HealthResponse {
  status: "ok" | "degraded";
  version: string;
  database: {
    available: boolean;
    users: number;
    transactions: number;
    generated_at: string | null;
  };
  features: Record<string, boolean>;
  checked_at: string;
}

export interface IdentityResponse {
  user_id: string;
  name_en: string;
  name_bn: string;
  persona: string | null;
  district: string | null;
  income_band: string | null;
  language_pref: Lang;
  cohort: string;
  is_demo_user: boolean;
}

export interface Provenance {
  prediction: string;
  assumption: string;
  explanation: string;
  source: "rule" | "model" | "template" | "llm";
  code: string | null;
  params: Record<string, number>;
}

/* GET /overview */
export interface OverviewResponse {
  user_id: string;
  window_days: number;
  until: string;
  transactions: number;
  inflow_bdt: number;
  outflow_bdt: number;
  fee_bdt: number;
  left_over_bdt: number;
  balance_bdt: number;
  top_categories: { key: string; amount_bdt: number }[];
}

/* GET /tips */
export interface Tip {
  id: string;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  reason_en: string;
  reason_bn: string;
}

export interface TipsResponse {
  user_id: string;
  tips: Tip[];
}

/* POST /forecast */
export type ForecastWindow = "latest" | "month_end";

export interface ForecastRequest {
  window?: ForecastWindow;
  language?: Lang;
}

export type PressureReason = "below_buffer" | "both";

export interface DayForecast {
  date: string;
  predicted_inflow_bdt: number;
  predicted_outflow_bdt: number;
  predicted_fee_bdt: number;
  predicted_net_bdt: number;
  predicted_balance_bdt: number | null;
  balance_low_bdt: number | null;
  balance_high_bdt: number | null;
  is_pressure_day: boolean;
  pressure_reason: PressureReason | null;
}

export interface ForecastMetrics {
  model_name: string;
  mae_bdt: number;
  rmse_bdt: number;
  baseline_name: string;
  baseline_mae_bdt: number;
  improvement_pct: number;
}

export interface Driver {
  feature: string;
  direction: "increases" | "decreases";
  impact_bdt: number;
  detail: string;
}

export interface SafeToSpend {
  amount_bdt: number;
  lowest_balance_bdt: number;
  lowest_date: string;
  safety_buffer_bdt: number;
  horizon_days: number;
  basis: "range" | "forecast";
}

export interface ForecastRange {
  target_coverage_pct: number;
  measured_coverage_pct: number;
  floor_held_pct: number;
  test_users: number;
}

export interface ForecastResponse {
  user_id: string;
  horizon_days: number;
  generated_at: string;
  generated_from: string | null;
  net_source: "model" | "difference" | "anchor";
  days: DayForecast[];
  pressure_days: string[];
  opening_balance_bdt: number | null;
  safety_buffer_bdt: number | null;
  safe_to_spend: SafeToSpend | null;
  range: ForecastRange | null;
  month_end_lift_pct: number;
  drivers: Driver[];
  metrics: ForecastMetrics | null;
  provenance: Provenance;
}

/* POST /savings-plan */
export interface SavingsPlanRequest {
  goal_bdt: number;
  months: number;
}

export type SuggestedAction = "reduce" | "delay" | "switch" | "do_nothing";

export interface TradeOffOption {
  kind: "smaller_goal" | "longer_time" | "spending_lever";
  code: "no_room" | "fits" | "reduce_to" | "extend_to" | "free_up";
  action: SuggestedAction;
  months: number | null;
  target_bdt: number | null;
  monthly_amount_bdt: number | null;
  monthly_effect_bdt: number | null;
}

export interface SavingsPlanResponse {
  user_id: string;
  goal_bdt: number;
  months: number;
  feasible: boolean;
  required_monthly_bdt: number;
  forecasted_surplus_bdt: number;
  safety_buffer_bdt: number;
  buffer_monthly_bdt: number;
  feasible_monthly_bdt: number;
  trade_offs: TradeOffOption[];
  do_nothing: { estimated_cost_bdt: number; horizon_months: number };
  pressure_days: string[];
  provenance: Provenance;
}

/* POST /anomalies */
export type AnomalyReason =
  | "possible_splitting"
  | "large_merchant_payment"
  | "rapid_repeat"
  | "off_hours"
  | "large_amount"
  | "above_fixed_limit";

export interface AnomalyItem {
  transaction_id: string;
  timestamp: string;
  amount_bdt: number;
  channel_key: string;
  category: string;
  reason_code: AnomalyReason;
  reason_params: Record<string, number | string>;
  suggested_action: SuggestedAction;
  suggested_channel_key: string | null;
}

export interface FeeSwitchSuggestion {
  cash_out_count: number;
  cash_out_volume_bdt: number;
  cash_out_rate_pct: number;
  fee_paid_bdt: number;
  window_days: number;
  alternative_channel_key: string;
  alternative_fee_bdt: number;
  potential_saving_bdt: number;
  adoption_range: string;
  assumed_saving_low_bdt: number;
  assumed_saving_high_bdt: number;
  bangla_qr_eligible_count: number | null;
  bangla_qr_eligible_volume_bdt: number | null;
  bangla_qr_cap_bdt: number | null;
}

export interface AnomalyResponse {
  user_id: string;
  window_days: number;
  items: AnomalyItem[];
  flagged_count: number;
  reviewed_count: number;
  fee_switch: FeeSwitchSuggestion | null;
  provenance: Provenance;
}

/* POST /chat-explain */
export interface ExplainRequest {
  message: string;
  language: Lang;
}

export type ExplainIntent =
  | "explain_transactions"
  | "forecast"
  | "savings_plan"
  | "fees"
  | "consistency"
  | "health_coach"
  | "anomalies"
  | "tradeoffs"
  | "tips"
  | "unknown";

export interface ExplainResponse {
  intent: ExplainIntent;
  answer_bn: string;
  answer_en: string;
  bullets_bn: string[];
  bullets_en: string[];
  source: Provenance["source"];
  blocked: boolean;
  provenance: Provenance | null;
}

/* POST /credit-readiness */
export type ConsistencyBand = "Building" | "Steady" | "Strong";

export interface SignalFactor {
  feature: string;
  direction: "improves" | "weakens";
  magnitude: number;
  plain_language: string;
}

export interface ConsistencySignalResponse {
  user_id: string;
  band: ConsistencyBand;
  factors: SignalFactor[];
  improvements: string[];
  not_a_decision: boolean;
  banner_en: string;
  banner_bn: string;
  auc: number | null;
  provenance: Provenance;
}

/* GET /health-coach */
export type HealthBand = "Fragile" | "Building" | "Steady" | "Strong";

export interface HealthFactor {
  key: string;
  label_en: string;
  label_bn: string;
  points: number;
  max_points: number;
  share: number;
  detail_en: string;
  detail_bn: string;
}

export interface HealthCoachResponse {
  user_id: string;
  score: number;
  score_max: number;
  band: HealthBand;
  band_bn: string;
  summary_bn: string;
  summary_en: string;
  factors: HealthFactor[];
  banner_bn: string;
  banner_en: string;
  provenance: Provenance;
}

/* GET /goal-templates */
export interface GoalTemplate {
  key: string;
  label_en: string;
  label_bn: string;
  description_en: string;
  description_bn: string;
  default_months: number;
  suggested_goal_bdt: number;
}

export interface GoalTemplatesResponse {
  user_id: string;
  templates: GoalTemplate[];
}

/* GET /metrics */
export interface ModelMetric {
  model_name: string;
  metric: string;
  flow: "inflow" | "outflow" | "net" | null;
  value: number;
  baseline_name: string | null;
  baseline_value: number | null;
  improvement_pct: number | null;
}

export type FairnessDimension = "persona" | "district" | "income_band";

export interface FairnessRow {
  dimension: FairnessDimension;
  group: string;
  metric: string;
  band: ConsistencyBand | null;
  value: number;
  relative_gap_pct: number;
  /** Larger than luck alone would give; the 15% verdict does not depend on it. */
  beyond_chance: boolean;
  /** The same forecast error in taka, for the error_share rows. */
  error_bdt: number | null;
}

export interface FairnessSummary {
  target_gap_pct: number;
  target_met: boolean;
  rows: number;
  rows_outside_target: number;
  rows_beyond_chance: number;
  worst_gap_pct: number;
  users: number | null;
  min_users_per_group: number | null;
  excluded_groups: number;
}

export interface GoalBacktest {
  users: number;
  plans: number;
  reachable: number;
  recommended: number;
  reached: number;
  hit_rate_pct: number | null;
  naive_recommended: number;
  naive_reached: number;
  naive_hit_rate_pct: number | null;
}

export interface RangeMetrics {
  target_coverage_pct: number;
  coverage_pct: number;
  target_floor_held_pct: number;
  floor_held_pct: number;
  median_width_bdt: number;
  simple_band_coverage_pct: number;
  simple_band_width_bdt: number;
  test_users: number;
  windows: number;
}

export interface CustomerImpactSummary {
  total_feedback: number;
  helpful_responses: number;
  helpful_feedback_rate_pct: number | null;
  understanding_responses: number;
  understood_count: number;
  understanding_rate_pct: number | null;
  recommendations_shown: number;
  recommendations_accepted: number;
  recommendations_rejected: number;
  actions_completed: number;
  recommendation_acceptance_rate_pct: number | null;
  action_completion_rate_pct: number | null;
  savings_plans_created: number;
  savings_plans_viewed: number;
  forecast_views: number;
  anomaly_views: number;
  copilot_usage: number;
  has_data: boolean;
}

export interface MetricsResponse {
  generated_at: string;
  forecast: ModelMetric[];
  anomaly: ModelMetric[];
  signal: ModelMetric[];
  fairness: FairnessRow[];
  fairness_summary: FairnessSummary | null;
  goal_backtest: GoalBacktest | null;
  forecast_range: RangeMetrics | null;
  impact: ModelMetric[];
  customer_impact: CustomerImpactSummary | null;
  notes: string[];
}

/* POST /parse-goal */
export interface ParseGoalResponse {
  goal_bdt: number | null;
  months: number | null;
  is_complete: boolean;
}

/* POST /feedback */
export type FeedbackFeature = "copilot" | "forecast" | "savings_plan" | "spending" | "tips" | "health_coach";

export interface FeedbackRequest {
  feature: FeedbackFeature;
  helpful: boolean;
  /** Left out unless the person answered the question. */
  understood?: boolean;
}

/* POST /events */
export type ProductEventType =
  | "forecast_viewed"
  | "savings_plan_viewed"
  | "savings_plan_created"
  | "recommendation_shown"
  | "recommendation_accepted"
  | "recommendation_rejected"
  | "recommendation_action_completed"
  | "anomaly_viewed"
  | "copilot_used";

export interface ProductEvent {
  feature: string;
  recommendation_id?: string;
  properties?: Record<string, string | number | boolean>;
}
