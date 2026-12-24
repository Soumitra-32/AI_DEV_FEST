"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { fetchExplain, fetchParseGoal, trackEvent } from "@/lib/api";
import type { ExplainResponse, Lang } from "@/lib/api-types";
import { isValidGoal, isValidMonths } from "@/lib/goal";
import { formatBDT, formatNumber, type MessageKey } from "@/lib/i18n";
import { useSpeech } from "@/lib/use-speech";
import Icon from "./icons";
import { useLanguage } from "./Language";

const EXAMPLES = ["ask.example.goal", "ask.example.fees", "ask.example.spending"] as const satisfies MessageKey[];

type Result =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "failed" }
  | { kind: "goal"; goalBdt: number; months: number | null }
  | { kind: "answer"; answer: ExplainResponse };

/** A sentence that names an amount to save becomes a goal; anything else gets an answer. */
async function resolve(message: string, language: Lang): Promise<Result> {
  const goal = await fetchParseGoal(message);
  if (goal.goal_bdt !== null && isValidGoal(goal.goal_bdt)) {
    const months = goal.months !== null && isValidMonths(goal.months) ? goal.months : null;
    return { kind: "goal", goalBdt: goal.goal_bdt, months };
  }
  return { kind: "answer", answer: await fetchExplain({ message, language }) };
}

export default function AskBox() {
  const { lang, tr } = useLanguage();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [heard, setHeard] = useState(false);
  const [result, setResult] = useState<Result>({ kind: "idle" });
  const speech = useSpeech(lang, (words, final) => {
    setText(words);
    setHeard(final);
  });

  const ask = async (message: string) => {
    const question = message.trim();
    if (!question || result.kind === "working") return;
    setHeard(false);
    setResult({ kind: "working" });
    void trackEvent("copilot_used", { feature: "copilot", properties: { query_length: question.length } });
    try {
      setResult(await resolve(question, lang));
    } catch {
      setResult({ kind: "failed" });
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) void ask(text);
    else input.current?.focus();
  };

  return (
    <div>
      <form onSubmit={onSubmit} className="ask-field">
        <label htmlFor={inputId} className="sr-only">
          {tr("ask.title")}
        </label>
        <input
          ref={input}
          id={inputId}
          className="min-h-12 w-full bg-transparent px-3.5 placeholder:text-muted focus:outline-none"
          value={text}
          maxLength={500}
          autoComplete="off"
          placeholder={tr("ask.placeholder")}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex items-center justify-between gap-2 p-1.5 pt-0">
          <button
            type="button"
            className="flex min-h-11 items-center gap-2 rounded-control px-2 text-sm text-muted hover:bg-soft hover:text-ink"
            onClick={speech.listening ? speech.stop : speech.start}
          >
            <Icon name={speech.listening ? "stop" : "mic"} size={20} />
            {tr(speech.listening ? "ask.stop" : "ask.speak")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={result.kind === "working"}>
            {tr("ask.submit")}
          </button>
        </div>
      </form>

      <div aria-live="polite">
        {speech.listening && <p className="mt-2 text-sm text-muted">{tr("ask.listening")}</p>}
        {heard && <p className="mt-2 text-sm text-muted">{tr("ask.heard")}</p>}
        {speech.error && <p className="mt-2 text-sm text-alert">{tr(speech.error)}</p>}
        {result.kind === "working" && <p className="mt-4 text-sm text-muted">{tr("ask.thinking")}</p>}
        {result.kind === "failed" && <p className="mt-4 text-sm text-alert">{tr("ask.failed")}</p>}
        {result.kind === "goal" && <GoalFound goalBdt={result.goalBdt} months={result.months} />}
        {result.kind === "answer" && <Answer answer={result.answer} />}
      </div>

      {result.kind === "idle" && (
        <ul aria-label={tr("ask.examples")} className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                type="button"
                className="btn text-left font-medium"
                onClick={() => {
                  setText(tr(example));
                  void ask(tr(example));
                }}
              >
                {tr(example)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GoalFound({ goalBdt, months }: { goalBdt: number; months: number | null }) {
  const { lang, tr } = useLanguage();
  const query = new URLSearchParams({ goal: String(goalBdt) });
  if (months !== null) query.set("months", String(months));
  const amount = formatBDT(goalBdt, lang);
  return (
    <div className="appear mt-4 flex flex-wrap items-center justify-between gap-3 rounded-control bg-soft p-4">
      <p>
        <span className="block text-sm text-muted">{tr("ask.goalFound")}</span>
        <strong>
          {months === null ? amount : tr("plan.templateLine", { amount, months: formatNumber(months, lang) })}
        </strong>
      </p>
      <Link href={`/plan?${query}`} className="btn btn-primary">
        {tr("ask.checkGoal")}
      </Link>
    </div>
  );
}

function Answer({ answer }: { answer: ExplainResponse }) {
  const { lang, tr } = useLanguage();
  const bullets = lang === "bn" ? answer.bullets_bn : answer.bullets_en;
  return (
    <div className="appear mt-4 rounded-control bg-soft p-4">
      <h3 className="text-sm text-muted">{tr("ask.answer")}</h3>
      <p className="mt-1">{lang === "bn" ? answer.answer_bn : answer.answer_en}</p>
      {bullets.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">{tr(answer.source === "llm" ? "ask.byAi" : "ask.byRule")}</p>
    </div>
  );
}
