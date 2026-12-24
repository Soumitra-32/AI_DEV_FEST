import { act, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { usePathname } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppHeader from "@/components/AppHeader";
import AskBox from "@/components/AskBox";
import BottomNav from "@/components/BottomNav";
import Feedback from "@/components/Feedback";
import GoalForm from "@/components/GoalForm";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/navigation";
import { themeEntry } from "@/lib/theme";
import { server } from "@/test/msw/server";
import { en, renderApp } from "@/test/render";

describe("Feedback", () => {
  const captureFeedback = () => {
    const sent: unknown[] = [];
    server.use(
      http.post("*/feedback", async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ status: "recorded" });
      }),
    );
    return sent;
  };

  it("sends only what was answered", async () => {
    const sent = captureFeedback();
    const { user } = renderApp(<Feedback feature="forecast" />);
    await user.click(screen.getByRole("button", { name: en("feedback.no") }));
    await user.click(screen.getByRole("button", { name: en("feedback.send") }));
    expect(await screen.findByText(en("feedback.thanks"))).toBeVisible();
    expect(sent).toEqual([{ feature: "forecast", helpful: false }]);
  });

  it("sends the second answer when it was given", async () => {
    const sent = captureFeedback();
    const { user } = renderApp(<Feedback feature="tips" />);
    await user.click(screen.getByRole("button", { name: en("feedback.yes") }));
    const [, understoodNo] = screen.getAllByRole("button", { name: en("feedback.no") });
    await user.click(understoodNo as HTMLElement);
    await user.click(screen.getByRole("button", { name: en("feedback.send") }));
    await screen.findByText(en("feedback.thanks"));
    expect(sent).toEqual([{ feature: "tips", helpful: true, understood: false }]);
  });

  it("keeps the answers when sending fails", async () => {
    server.use(http.post("*/feedback", () => HttpResponse.error()));
    const { user } = renderApp(<Feedback feature="tips" />);
    await user.click(screen.getByRole("button", { name: en("feedback.yes") }));
    await user.click(screen.getByRole("button", { name: en("feedback.send") }));
    expect(await screen.findByRole("alert")).toHaveTextContent(en("feedback.failed"));
    expect(screen.getByRole("button", { name: en("feedback.send") })).toBeEnabled();
  });
});

describe("GoalForm", () => {
  it("shows its starting amounts in the digits of the language that is on, but leaves typed ones alone", async () => {
    const { user } = renderApp(
      <>
        <AppHeader />
        <GoalForm goalBdt={30000} months={2} onSubmit={vi.fn()} />
      </>,
      "bn",
    );
    const [amount, months] = screen.getAllByRole("textbox") as [HTMLElement, HTMLElement];
    expect(amount).toHaveValue("৩০,০০০");
    await user.clear(months);
    await user.type(months, "৪");
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(amount).toHaveValue("30,000");
    expect(months).toHaveValue("৪");
  });
});

describe("navigation", () => {
  it("switches the whole app to the other language and remembers it", async () => {
    const { user } = renderApp(<AppHeader />, "bn");
    expect(document.documentElement.lang).toBe("bn");
    await user.click(screen.getByRole("button", { name: "English" }));
    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("shonchoy_language")).toBe('"en"');
    expect(screen.getByText(en("app.demo"))).toBeVisible();
  });

  it("switches to dark colours, remembers it, and offers the way back", async () => {
    const { user } = renderApp(<AppHeader />);
    expect(document.documentElement.dataset.theme).toBe("light");
    await user.click(screen.getByRole("button", { name: en("theme.dark") }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(themeEntry.key)).toBe('"dark"');
    await user.click(screen.getByRole("button", { name: en("theme.light") }));
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("reaches every screen from the header and marks the current one", () => {
    vi.mocked(usePathname).mockReturnValue("/tips");
    renderApp(<AppHeader />);
    for (const item of [...PRIMARY_NAV, ...MORE_NAV]) {
      expect(screen.getByRole("link", { name: en(item.label) })).toHaveAttribute("href", item.href);
    }
    expect(screen.getByRole("link", { name: en("nav.tips") })).toHaveAttribute("aria-current", "page");
    expect(document.title).toBe(`${en("nav.tips")} · ${en("app.name")}`);
  });

  it("opens the rest on a phone and closes with Escape, returning focus", async () => {
    const { user } = renderApp(<BottomNav />);
    const more = screen.getByRole("button", { name: en("nav.more") });
    await user.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: en("nav.health") })).toBeVisible();
    await user.tab({ shift: true });
    await user.keyboard("{Escape}");
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
  });

  it("closes the menu when something else is pressed", async () => {
    const { user } = renderApp(<BottomNav />);
    await user.click(screen.getByRole("button", { name: en("nav.more") }));
    await user.click(document.body);
    expect(screen.queryByRole("link", { name: en("nav.health") })).not.toBeInTheDocument();
  });
});

describe("speaking a question", () => {
  class FakeRecognizer {
    static current: FakeRecognizer;
    lang = "";
    interimResults = false;
    onresult: ((event: { results: unknown }) => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    start = vi.fn();
    stop = vi.fn();
    abort = vi.fn();
    constructor() {
      FakeRecognizer.current = this;
    }
  }

  afterEach(() => vi.unstubAllGlobals());

  it("writes down what it heard and waits for the person to send it", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognizer);
    const { user } = renderApp(<AskBox />, "en");
    await user.click(screen.getByRole("button", { name: en("ask.speak") }));
    expect(FakeRecognizer.current.lang).toBe("en-US");
    expect(screen.getByText(en("ask.listening"))).toBeVisible();
    act(() => {
      FakeRecognizer.current.onresult?.({ results: [[{ transcript: "save 5000" }]] });
      FakeRecognizer.current.onend?.();
    });
    expect(screen.getByLabelText(en("ask.title"))).toHaveValue("save 5000");
    expect(screen.getByText(en("ask.heard"))).toBeVisible();
  });

  it("explains a blocked microphone", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognizer);
    const { user } = renderApp(<AskBox />);
    await user.click(screen.getByRole("button", { name: en("ask.speak") }));
    act(() => {
      FakeRecognizer.current.onerror?.({ error: "not-allowed" });
      FakeRecognizer.current.onend?.();
    });
    expect(screen.getByText(en("ask.denied"))).toBeVisible();
  });

  it("says when the browser cannot listen", async () => {
    const { user } = renderApp(<AskBox />);
    await user.click(screen.getByRole("button", { name: en("ask.speak") }));
    expect(screen.getByText(en("ask.unsupported"))).toBeVisible();
  });

  it("lets go of the microphone when the screen closes", async () => {
    vi.stubGlobal("SpeechRecognition", FakeRecognizer);
    const { user, unmount } = renderApp(<AskBox />);
    await user.click(screen.getByRole("button", { name: en("ask.speak") }));
    unmount();
    expect(FakeRecognizer.current.abort).toHaveBeenCalled();
  });
});
