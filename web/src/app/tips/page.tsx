"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Icon from "@/components/icons";
import { useLanguage } from "@/components/Language";
import PageEnd from "@/components/PageEnd";
import { Card, Loading, PageHeader, QueryView } from "@/components/ui";
import { fetchTips, trackEvent } from "@/lib/api";
import type { ProductEventType, Tip } from "@/lib/api-types";
import { useDeviceEntry } from "@/lib/device-store";
import { tipChoicesEntry, type TipChoice, type TipChoices } from "@/lib/tip-choices";
import { useQuery } from "@/lib/use-query";

const CHOICE_EVENT: Record<TipChoice, ProductEventType> = {
  trying: "recommendation_accepted",
  done: "recommendation_action_completed",
  hidden: "recommendation_rejected",
};

async function loadTips() {
  const response = await fetchTips();
  for (const tip of response.tips) {
    void trackEvent("recommendation_shown", { feature: "tips", recommendation_id: tip.id });
  }
  return response;
}

export default function TipsPage() {
  const { tr } = useLanguage();
  const tips = useQuery("tips", loadTips);
  return (
    <>
      <PageHeader title={tr("tips.title")} note={tr("tips.subtitle")} />
      <QueryView
        query={tips}
        loading={
          <div className="card">
            <Loading rows={5} />
          </div>
        }
      >
        {(data) => <TipLists tips={data.tips} />}
      </QueryView>
      <PageEnd feature="tips" />
    </>
  );
}

/** One tip leads, the rest wait folded up, so there is one thing to decide at a time. */
function TipLists({ tips }: { tips: Tip[] }) {
  const { lang, tr } = useLanguage();
  const [saved, saveChoices] = useDeviceEntry(tipChoicesEntry);
  const choices: TipChoices = saved ?? {};
  const visible = tips.filter((tip) => choices[tip.id] !== "hidden");
  const hidden = tips.filter((tip) => choices[tip.id] === "hidden");
  // Picked once per visit: marking the lead as done should not swap it out from under the reader.
  const [leadId, setLeadId] = useState(() => visible.find((tip) => choices[tip.id] !== "done")?.id);
  const lead = visible.find((tip) => tip.id === leadId) ?? visible[0];
  const others = visible.filter((tip) => tip !== lead);
  const leadTitle = useRef<HTMLHeadingElement>(null);
  /** The pressed button disappears with its tip, so focus and scroll move to the tip now in front. */
  const bringForward = (id: string | undefined, update: () => void) => {
    flushSync(() => {
      setLeadId(id);
      update();
    });
    leadTitle.current?.focus();
  };
  const pick = (tip: Tip, choice: TipChoice) => {
    if (tip === lead && choice === "hidden") {
      const next = others.find((other) => choices[other.id] !== "done")?.id;
      bringForward(next, () => choose(tip.id, choice));
    } else {
      choose(tip.id, choice);
    }
  };

  const choose = (id: string, choice: TipChoice) => {
    saveChoices({ ...choices, [id]: choice });
    void trackEvent(CHOICE_EVENT[choice], { feature: "tips", recommendation_id: id });
  };
  const undo = (id: string) => {
    const { [id]: _removed, ...rest } = choices;
    saveChoices(rest);
  };

  const title = (tip: Tip) => (lang === "bn" ? tip.title_bn : tip.title_en);
  const body = (tip: Tip) => (lang === "bn" ? tip.body_bn : tip.body_en);
  const reason = (tip: Tip) => tr("tips.because", { reason: lang === "bn" ? tip.reason_bn : tip.reason_en });
  const actions = (tip: Tip) => (
    <TipActions
      choice={choices[tip.id]}
      onChoose={(choice) => pick(tip, choice)}
      onUndo={() => undo(tip.id)}
    />
  );

  return (
    <>
      <div className="cards items-start lg:grid-cols-[1fr_1fr]">
        <section className="card lg:sticky lg:top-6">
          {lead ? (
            <>
              <p className="text-sm text-muted">{tr("tips.first")}</p>
              <h2 ref={leadTitle} tabIndex={-1} className="mt-1 text-2xl outline-none md:text-3xl">
                {title(lead)}
              </h2>
              <p className="mt-3">{body(lead)}</p>
              <p className="mt-3 border-t border-rule pt-3 text-sm text-muted">{reason(lead)}</p>
              {actions(lead)}
            </>
          ) : (
            <p>{tr(tips.length === 0 ? "tips.none" : "tips.allHidden")}</p>
          )}
        </section>

        <div className="cards">
          {others.length > 0 && (
            <Card title={tr("tips.more")}>
              <ul className="divide-y divide-rule border-t border-rule">
                {others.map((tip) => (
                  <li key={tip.id}>
                    <details className="group">
                      <summary className="row-btn">
                        <span className="min-w-0 flex-1">
                          <strong className="font-semibold">{title(tip)}</strong>{" "}
                          <span className="block text-sm text-muted">{reason(tip)}</span>
                        </span>
                        <TipState choice={choices[tip.id]} />
                        <span className="transition-transform group-open:rotate-90">
                          <Icon name="chevron" size={18} />
                        </span>
                      </summary>
                      <div className="pb-4">
                        <p>{body(tip)}</p>
                        {actions(tip)}
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {hidden.length > 0 && (
            <Card title={tr("tips.hiddenTitle")}>
              <ul className="divide-y divide-rule border-t border-rule">
                {hidden.map((tip) => (
                  <li key={tip.id} className="flex flex-wrap items-center justify-between gap-x-4 py-1.5">
                    {title(tip)}
                    <button
                      type="button"
                      className="link-btn"
                      aria-label={`${tr("state.undo")}: ${title(tip)}`}
                      onClick={() => bringForward(tip.id, () => undo(tip.id))}
                    >
                      {tr("state.undo")}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
      {tips.length > 0 && <p className="mt-4 text-sm text-muted">{tr("tips.stored")}</p>}
    </>
  );
}

/** Says on a folded row what was already decided about that tip. */
function TipState({ choice }: { choice: TipChoice | undefined }) {
  const { tr } = useLanguage();
  if (choice !== "trying" && choice !== "done") return null;
  return (
    <span className="shrink-0 text-sm font-semibold text-accent">
      {tr(choice === "done" ? "tips.doneState" : "tips.trying")}
    </span>
  );
}

function TipActions({
  choice,
  onChoose,
  onUndo,
}: {
  choice: TipChoice | undefined;
  onChoose: (choice: TipChoice) => void;
  onUndo: () => void;
}) {
  const { tr } = useLanguage();
  if (choice === undefined) {
    return (
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => onChoose("trying")}>
          {tr("tips.try")}
        </button>
        <button type="button" className="btn" onClick={() => onChoose("hidden")}>
          {tr("tips.hide")}
        </button>
      </div>
    );
  }
  return (
    <div role="status" className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="flex items-center gap-2 font-semibold text-accent">
        {choice === "done" && <Icon name="check" size={20} />}
        {tr(choice === "done" ? "tips.doneState" : "tips.trying")}
      </span>
      {choice === "trying" && (
        <button type="button" className="btn btn-primary" onClick={() => onChoose("done")}>
          {tr("tips.done")}
        </button>
      )}
      <button type="button" className="link-btn" onClick={onUndo}>
        {tr("state.undo")}
      </button>
    </div>
  );
}
