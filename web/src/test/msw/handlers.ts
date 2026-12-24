import { http, HttpResponse } from "msw";
import * as fixtures from "../fixtures";

export const handlers = [
  http.get("*/health", () => HttpResponse.json(fixtures.health)),
  http.get("*/me", () => HttpResponse.json(fixtures.identity)),
  http.get("*/overview", () => HttpResponse.json(fixtures.overview)),
  http.get("*/tips", () => HttpResponse.json(fixtures.tips)),
  http.get("*/health-coach", () => HttpResponse.json(fixtures.healthCoach)),
  http.get("*/goal-templates", () => HttpResponse.json(fixtures.goalTemplates)),
  http.get("*/metrics", () => HttpResponse.json(fixtures.metrics)),
  http.post("*/forecast", () => HttpResponse.json(fixtures.forecast)),
  http.post("*/savings-plan", () => HttpResponse.json(fixtures.plan)),
  http.post("*/anomalies", () => HttpResponse.json(fixtures.anomalies)),
  http.post("*/credit-readiness", ({ request }) => {
    const language = new URL(request.url).searchParams.get("language");
    return HttpResponse.json(language === "bn" ? fixtures.signalInBangla : fixtures.signal);
  }),
  http.post("*/chat-explain", () => HttpResponse.json(fixtures.explain)),
  http.post("*/parse-goal", () => HttpResponse.json({ goal_bdt: null, months: null, confidence: 0 })),
  http.post("*/events", () => HttpResponse.json({ status: "recorded" })),
  http.post("*/feedback", () => HttpResponse.json({ status: "recorded" })),
];
