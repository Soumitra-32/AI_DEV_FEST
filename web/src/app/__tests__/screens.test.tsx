import { screen, waitFor, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { useRouter, useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ForecastPage from "@/app/forecast/page";
import HealthPage from "@/app/health/page";
import MetricsPage from "@/app/metrics/page";
import HomePage from "@/app/page";
import PlanPage from "@/app/plan/page";
import SignalPage from "@/app/signal/page";
import SpendingPage from "@/app/spending/page";
import TipsPage from "@/app/tips/page";
import type { AnomalyResponse, ForecastResponse } from "@/lib/api-types";
import { savedGoalEntry, today } from "@/lib/goal";
import { formatBDT } from "@/lib/i18n";
import * as fixtures from "@/test/fixtures";
import { server } from "@/test/msw/server";
import { en, renderApp } from "@/test/render";

const SCREENS = [
  ["home", HomePage],
  ["forecast", ForecastPage],
  ["plan", PlanPage],
  ["spending", SpendingPage],
  ["tips", TipsPage],
  ["health", HealthPage],
  ["signal", SignalPage],
  ["metrics", MetricsPage],
] as const;

const loaded = () => waitFor(() => expect(screen.queryByText(en("state.loading"))).not.toBeInTheDocument());

function openWith(query: string) {
  vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams(query) as ReadonlyURLSearchParams);
}

beforeEach(() => openWith(""));

describe.each(SCREENS)("%s screen", (name, Screen) => {
  it("loads without accessibility problems", async () => {
    if (name === "plan") openWith("goal=30000&months=6");
    const { container } = renderApp(<Screen />);
    await loaded();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect((await axe(container)).violations).toEqual([]);
  });

  it("shows no English sentence to a Bangla reader", async () => {
    const { container } = renderApp(<Screen />, "bn");
    await waitFor(() => expect(container.querySelector("[role=status] .animate-pulse, .animate-pulse")).toBeNull());
    // Names such as AUC or "Bangla QR" may stay; three English words in a row may not.
    expect(container.textContent).not.toMatch(/[A-Za-z]{2,} [A-Za-z]{2,} [A-Za-z]{2,}/);
  });

  it("offers another try when the server is down", async () => {
    server.use(http.all("*", () => HttpResponse.error()));
    const { user } = renderApp(<Screen />);
    const retry = await screen.findAllByRole("button", { name: en("state.retry") });
    server.resetHandlers();
    for (const button of retry) await user.click(button);
    await waitFor(() => expect(screen.queryByText(en("state.failed"))).not.toBeInTheDocument());
  });
});

describe("home", () => {
  it("leads with the amount that is safe to spend", async () => {
    renderApp(<HomePage />);
    const amount = formatBDT(fixtures.forecast.safe_to_spend?.amount_bdt ?? NaN, "en");
    expect(await screen.findByText(amount)).toBeVisible();
  });

  it("turns a sentence with an amount into a goal, without putting the words in the address", async () => {
    server.use(http.post("*/parse-goal", () => HttpResponse.json({ goal_bdt: 30000, months: 6, confidence: 1 })));
    const { user } = renderApp(<HomePage />);
    await user.type(screen.getByRole("textbox"), "I want to save 30000 in 6 months");
    await user.click(screen.getByRole("button", { name: en("ask.submit") }));
    expect(await screen.findByRole("link", { name: en("ask.checkGoal") })).toHaveAttribute(
      "href",
      "/plan?goal=30000&months=6",
    );
  });

  it("answers any other question", async () => {
    const { user } = renderApp(<HomePage />);
    await user.type(screen.getByRole("textbox"), "Where did my money go?{Enter}");
    expect(await screen.findByText(fixtures.explain.answer_en)).toBeVisible();
  });
});

describe("forecast", () => {
  it("asks for the month-end period when the address says so", async () => {
    openWith("window=month_end");
    const asked = vi.fn();
    server.use(
      http.post("*/forecast", async ({ request }) => {
        asked(await request.json());
        return HttpResponse.json(fixtures.forecast);
      }),
    );
    renderApp(<ForecastPage />);
    await loaded();
    expect(asked).toHaveBeenCalledWith(expect.objectContaining({ window: "month_end" }));
    expect(screen.getByRole("button", { name: en("forecast.window.month_end") })).toHaveAttribute("aria-pressed", "true");
  });

  it("lists the tight days, and the heaviest days when none are tight", async () => {
    const [first, ...rest] = fixtures.forecast.days;
    if (!first) throw new Error("the fixture has no days");
    const tight: ForecastResponse = {
      ...fixtures.forecast,
      days: [{ ...first, is_pressure_day: true, pressure_reason: "below_buffer" }, ...rest],
    };
    const { unmount } = renderApp(<ForecastPage />);
    expect(await screen.findByText(en("forecast.noTight"))).toBeVisible();
    unmount();

    server.use(http.post("*/forecast", () => HttpResponse.json(tight)));
    renderApp(<ForecastPage />);
    expect(await screen.findByText(en("forecast.tight.below_buffer"))).toBeVisible();
    expect(screen.queryByText(en("forecast.noTight"))).not.toBeInTheDocument();
  });

  it("shows every day in the table", async () => {
    renderApp(<ForecastPage />);
    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(fixtures.forecast.days.length + 1);
  });
});

describe("plan", () => {
  it("explains a goal it cannot check instead of sending it", async () => {
    const { user } = renderApp(<PlanPage />);
    await user.type(screen.getByLabelText(en("plan.goal")), "lots");
    await user.type(screen.getByLabelText(en("plan.months")), "99");
    await user.click(screen.getAllByRole("button", { name: en("plan.submit") })[0] as HTMLElement);
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(useRouter().replace).not.toHaveBeenCalled();
  });

  it("accepts Bangla digits", async () => {
    const { user } = renderApp(<PlanPage />);
    await user.type(screen.getByLabelText(en("plan.goal")), "৩০,০০০");
    await user.type(screen.getByLabelText(en("plan.months")), "৬{Enter}");
    expect(useRouter().replace).toHaveBeenCalledWith("/plan?goal=30000&months=6", { scroll: false });
  });

  it("offers a smaller goal when the first does not fit", async () => {
    openWith("goal=90000&months=6");
    server.use(http.post("*/savings-plan", () => HttpResponse.json(fixtures.planTooBig)));
    const { user } = renderApp(<PlanPage />);
    const [use] = await screen.findAllByRole("button", { name: en("plan.use") });
    await user.click(use as HTMLElement);
    expect(useRouter().replace).toHaveBeenCalledWith(expect.stringMatching(/^\/plan\?goal=\d+&months=\d+$/), { scroll: false });
  });

  it("saves a goal, records a deposit, and undoes both", async () => {
    openWith("goal=30000&months=6");
    const { user } = renderApp(<PlanPage />);
    await user.click(await screen.findByRole("button", { name: en("plan.save") }));

    await user.type(screen.getByLabelText(en("goal.add")), "1500{Enter}");
    const summary = en("goal.of", { saved: "৳1,500", goal: "৳30,000" });
    expect(screen.getByText(summary)).toBeVisible();

    await user.click(screen.getByRole("button", { name: en("goal.undoLast", { amount: "৳1,500" }) }));
    expect(screen.queryByText(summary)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en("goal.remove") }));
    expect(localStorage.getItem(savedGoalEntry.key)).toBeNull();
    await user.click(screen.getByRole("button", { name: en("state.undo") }));
    expect(localStorage.getItem(savedGoalEntry.key)).toContain('"goalBdt":30000');
  });

  it("says when there is no full month of history to plan on", async () => {
    openWith("goal=30000&months=6");
    server.use(
      http.post("*/savings-plan", () =>
        HttpResponse.json({
          ...fixtures.plan,
          provenance: { ...fixtures.plan.provenance, code: "partial_month", params: { months: 0, buffer_days: 3 } },
        }),
      ),
    );
    renderApp(<PlanPage />);
    expect(await screen.findByText(en("plan.assumption.partial"))).toBeInTheDocument();
  });

  it("refuses a deposit that is not an amount", async () => {
    localStorage.setItem(
      savedGoalEntry.key,
      JSON.stringify({ goalBdt: 30000, months: 6, startedOn: today(), deposits: [] }),
    );
    const { user } = renderApp(<PlanPage />);
    await user.type(await screen.findByLabelText(en("goal.add")), "some{Enter}");
    expect(screen.getByText(en("goal.addError"))).toBeVisible();
  });
});

describe("spending", () => {
  it("says so plainly when nothing stood out", async () => {
    renderApp(<SpendingPage />);
    const count = String(fixtures.anomalies.reviewed_count);
    expect(await screen.findByText(en("spending.unusualNone", { count }))).toBeVisible();
  });

  it("gives the reason for a payment that did", async () => {
    const flagged: AnomalyResponse = {
      ...fixtures.anomalies,
      flagged_count: 1,
      items: [
        {
          transaction_id: "t1",
          timestamp: "2025-06-20T02:14:00",
          amount_bdt: 9000,
          channel_key: "cash_out_agent",
          category: "cash_out",
          reason_code: "large_amount",
          reason_params: { ratio: 4.2 },
          suggested_action: "switch",
          suggested_channel_key: "cash_out_app",
        },
      ],
    };
    server.use(http.post("*/anomalies", () => HttpResponse.json(flagged)));
    renderApp(<SpendingPage />);
    expect(await screen.findByText(/4\.2/)).toBeVisible();
    expect(screen.getByText("৳9,000")).toBeVisible();
  });
});

describe("tips", () => {
  it("remembers a choice, reports it, and can undo it", async () => {
    const events: unknown[] = [];
    server.use(
      http.post("*/events", async ({ request }) => {
        events.push(await request.json());
        return HttpResponse.json({ status: "recorded" });
      }),
    );
    const [tip] = fixtures.tips.tips;
    if (!tip) throw new Error("the fixture has no tips");
    const { user } = renderApp(<TipsPage />);
    const [hide] = await screen.findAllByRole("button", { name: en("tips.hide") });
    await user.click(hide as HTMLElement);
    expect(localStorage.getItem("shonchoy_tip_choices")).toBe(JSON.stringify({ [tip.id]: "hidden" }));
    await waitFor(() =>
      expect(events).toContainEqual({ event_type: "recommendation_rejected", feature: "tips", recommendation_id: tip.id }),
    );
    await user.click(screen.getByRole("button", { name: `${en("state.undo")}: ${tip.title_en}` }));
    expect(screen.getByRole("heading", { level: 2, name: tip.title_en })).toBeVisible();
  });

  it("counts a tip as done only after it was tried", async () => {
    const { user } = renderApp(<TipsPage />);
    const [tryIt] = await screen.findAllByRole("button", { name: en("tips.try") });
    expect(screen.queryByRole("button", { name: en("tips.done") })).not.toBeInTheDocument();
    await user.click(tryIt as HTMLElement);
    await user.click(screen.getByRole("button", { name: en("tips.done") }));
    expect(screen.getByText(en("tips.doneState"))).toBeVisible();
  });
});

describe("metrics", () => {
  it("states the misses as plainly as the wins", async () => {
    renderApp(<MetricsPage />);
    expect((await screen.findAllByText(en("metrics.missed"))).length).toBeGreaterThan(0);
  });

  it("judges the planner against how many goals were within reach, not only its yes answers", async () => {
    const goals = { users: 75, plans: 100, reachable: 60, recommended: 10, reached: 5 };
    server.use(
      http.get("*/metrics", () =>
        HttpResponse.json({
          ...fixtures.metrics,
          goal_backtest: { ...goals, hit_rate_pct: 50, naive_recommended: 0, naive_reached: 0, naive_hit_rate_pct: null },
        }),
      ),
    );
    renderApp(<MetricsPage />);
    const verdict = await screen.findByText(
      en("metrics.verdict.goals", { plans: "100", recommended: "10", reached: "5", missed: "55" }),
      { exact: false },
    );
    expect(verdict).toHaveTextContent(en("metrics.missed"));
  });

  it("can show only the fairness rows outside the target", async () => {
    const { user } = renderApp(<MetricsPage />);
    const table = await screen.findByRole("group", { name: en("metrics.fairness") });
    const target = fixtures.metrics.fairness_summary?.target_gap_pct ?? NaN;
    const outside = fixtures.metrics.fairness.filter((row) => Math.abs(row.relative_gap_pct) > target);
    await user.click(screen.getByRole("checkbox"));
    expect(within(table).getAllByRole("row")).toHaveLength(outside.length + 1);
  });
});
