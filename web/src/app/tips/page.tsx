"use client";

import Feedback from "@/components/Feedback";
import { useLanguage } from "@/components/Language";
import { NotADecision, PageHeader, QueryView, Section } from "@/components/ui";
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
      <PageHeader title={tr("tips.title")} subtitle={tr("tips.subtitle")} />
      <QueryView query={tips}>{(data) => <TipLists tips={data.tips} />}</QueryView>
      <Feedback feature="tips" />
      <NotADecision />
    </>
  );
}

function TipLists({ tips }: { tips: Tip[] }) {
  const { lang, tr } = useLanguage();
  const [saved, saveChoices] = useDeviceEntry(tipChoicesEntry);
  const choices: TipChoices = saved ?? {};
  const visible = tips.filter((tip) => choices[tip.id] !== "hidden");
  const hidden = tips.filter((tip) => choices[tip.id] === "hidden");

  const choose = (id: string, choice: TipChoice) => {
    saveChoices({ ...choices, [id]: choice });
    void trackEvent(CHOICE_EVENT[choice], { feature: "tips", recommendation_id: id });
  };
  const undo = (id: string) => {
    const { [id]: _removed, ...rest } = choices;
    saveChoices(rest);
  };

  if (tips.length === 0) return <p className="pb-7">{tr("tips.none")}</p>;
  return (
    <>
      {visible.length === 0 && <p className="pb-7">{tr("tips.allHidden")}</p>}
      <ul>
        {visible.map((tip) => (
          <li key={tip.id} className="border-t border-rule py-6">
            <h2 className="text-lg">{lang === "bn" ? tip.title_bn : tip.title_en}</h2>
            <p className="mt-1">{lang === "bn" ? tip.body_bn : tip.body_en}</p>
            <p className="mt-1 text-sm text-muted">
              {tr("tips.because", { reason: lang === "bn" ? tip.reason_bn : tip.reason_en })}
            </p>
            <TipActions
              choice={choices[tip.id]}
              onChoose={(choice) => choose(tip.id, choice)}
              onUndo={() => undo(tip.id)}
            />
          </li>
        ))}
      </ul>
      <p className="border-t border-rule py-4 text-sm text-muted">{tr("tips.stored")}</p>
      {hidden.length > 0 && (
        <Section title={tr("tips.hiddenTitle")}>
          <ul className="divide-y divide-rule">
            {hidden.map((tip) => {
              const title = lang === "bn" ? tip.title_bn : tip.title_en;
              return (
                <li key={tip.id} className="flex flex-wrap items-center justify-between gap-x-4 py-1.5">
                  {title}
                  <button
                    type="button"
                    className="link-btn"
                    aria-label={`${tr("state.undo")}: ${title}`}
                    onClick={() => undo(tip.id)}
                  >
                    {tr("state.undo")}
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </>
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
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => onChoose("trying")}>
          {tr("tips.try")}
        </button>
        <button type="button" className="btn text-muted" onClick={() => onChoose("hidden")}>
          {tr("tips.hide")}
        </button>
      </div>
    );
  }
  return (
    <div role="status" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="font-semibold text-accent">{tr(choice === "done" ? "tips.doneState" : "tips.trying")}</span>
      {choice === "trying" && (
        <button type="button" className="btn" onClick={() => onChoose("done")}>
          {tr("tips.done")}
        </button>
      )}
      <button type="button" className="link-btn" onClick={onUndo}>
        {tr("state.undo")}
      </button>
    </div>
  );
}
