/** Typed client for the FastAPI backend. */

import type {
  AnomalyResponse,
  ConsistencySignalResponse,
  ExplainRequest,
  ExplainResponse,
  FeedbackRequest,
  ForecastRequest,
  ForecastResponse,
  GoalTemplatesResponse,
  HealthCoachResponse,
  HealthResponse,
  IdentityResponse,
  Lang,
  MetricsResponse,
  OverviewResponse,
  ParseGoalResponse,
  ProductEvent,
  ProductEventType,
  SavingsPlanRequest,
  SavingsPlanResponse,
  TipsResponse,
} from "./api-types";

export const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const DEMO_TOKEN = process.env.NEXT_PUBLIC_DEMO_TOKEN ?? "";

// A sleeping free-tier server needs close to a minute to answer its first request.
const TIMEOUT_MS = 60_000;

export class ApiError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
  ) {
    super(`${path} answered ${status}`);
    this.name = "ApiError";
  }
}

export function buildApiUrl(path: string, base: string = BASE_URL): string {
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
    headers: { "Content-Type": "application/json", "X-Demo-Token": DEMO_TOKEN },
  });
  if (!response.ok) throw new ApiError(path, response.status);
  return (await response.json()) as T;
}

function post<T>(path: string, body: object): Promise<T> {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) });
}

export const fetchHealth = () => request<HealthResponse>("/health");
export const fetchIdentity = () => request<IdentityResponse>("/me");
export const fetchOverview = () => request<OverviewResponse>("/overview");
export const fetchTips = () => request<TipsResponse>("/tips");
export const fetchHealthCoach = () => request<HealthCoachResponse>("/health-coach");
export const fetchGoalTemplates = () => request<GoalTemplatesResponse>("/goal-templates");
export const fetchMetrics = () => request<MetricsResponse>("/metrics");

export const fetchForecast = ({ window = "latest", language = "bn" }: ForecastRequest = {}) =>
  post<ForecastResponse>("/forecast", { horizon_days: 14, window, language });

export const fetchSavingsPlan = (body: SavingsPlanRequest) => post<SavingsPlanResponse>("/savings-plan", body);

export const fetchAnomalies = () => post<AnomalyResponse>("/anomalies", { window_days: 30, limit: 20 });

export const fetchExplain = (body: ExplainRequest) => post<ExplainResponse>("/chat-explain", body);

export const fetchConsistency = (language: Lang) =>
  post<ConsistencySignalResponse>(`/credit-readiness?language=${language}`, {});

export const fetchParseGoal = (message: string) => post<ParseGoalResponse>("/parse-goal", { message });

export const postFeedback = (body: FeedbackRequest) => post<{ status: "recorded" }>("/feedback", body);

/** Record a product event. Usage counts must never get in the way of the screen, so this cannot fail. */
export async function trackEvent(type: ProductEventType, event: ProductEvent): Promise<void> {
  try {
    await post("/events", { event_type: type, ...event });
  } catch (error) {
    if (process.env.NODE_ENV === "development") console.warn(`event ${type} was not recorded`, error);
  }
}
