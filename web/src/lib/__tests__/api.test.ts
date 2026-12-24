import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { ApiError, buildApiUrl, fetchConsistency, fetchForecast, fetchOverview, trackEvent } from "@/lib/api";
import { server } from "@/test/msw/server";

describe("buildApiUrl", () => {
  it.each([
    ["/forecast", "http://localhost:8000"],
    ["/forecast", "http://localhost:8000/"],
    ["forecast", "http://localhost:8000///"],
  ])("joins %s and %s with one slash", (path, base) => {
    expect(buildApiUrl(path, base)).toBe("http://localhost:8000/forecast");
  });
});

describe("requests", () => {
  it("sends the demo token and the chosen forecast window", async () => {
    let header: string | null = null;
    let body: unknown;
    server.use(
      http.post("*/forecast", async ({ request }) => {
        header = request.headers.get("X-Demo-Token");
        body = await request.json();
        return HttpResponse.json({});
      }),
    );
    await fetchForecast({ window: "month_end" });
    expect(header).not.toBeNull();
    expect(body).toEqual({ horizon_days: 14, window: "month_end", language: "bn" });
  });

  it("asks for the consistency reading in the reader's language", async () => {
    let language: string | null = null;
    server.use(
      http.post("*/credit-readiness", ({ request }) => {
        language = new URL(request.url).searchParams.get("language");
        return HttpResponse.json({});
      }),
    );
    await fetchConsistency("en");
    expect(language).toBe("en");
  });

  it("reports the status of a refused request", async () => {
    server.use(http.get("*/overview", () => HttpResponse.json({ detail: "no" }, { status: 403 })));
    const failure = await fetchOverview().catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiError);
    expect(failure).toMatchObject({ path: "/overview", status: 403 });
  });
});

describe("trackEvent", () => {
  it("sends the event type with its details", async () => {
    const seen = vi.fn();
    server.use(
      http.post("*/events", async ({ request }) => {
        seen(await request.json());
        return HttpResponse.json({ status: "recorded" });
      }),
    );
    await trackEvent("forecast_viewed", { feature: "forecast" });
    expect(seen).toHaveBeenCalledWith({ event_type: "forecast_viewed", feature: "forecast" });
  });

  it("never throws when the server is down", async () => {
    server.use(http.post("*/events", () => HttpResponse.error()));
    await expect(trackEvent("forecast_viewed", { feature: "forecast" })).resolves.toBeUndefined();
  });
});
