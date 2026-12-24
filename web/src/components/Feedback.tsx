"use client";

import { useState } from "react";
import { postFeedback } from "@/lib/api";
import type { FeedbackFeature } from "@/lib/api-types";
import type { MessageKey } from "@/lib/i18n";
import { useLanguage } from "./Language";

function YesNo({
  question,
  hint,
  value,
  onChange,
}: {
  question: MessageKey;
  hint?: MessageKey;
  value: boolean | null;
  onChange: (answer: boolean) => void;
}) {
  const { tr } = useLanguage();
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="float-left mr-3 text-sm">
        {tr(question)}
        {hint && <span className="ml-1.5 text-muted">({tr(hint)})</span>}
      </legend>
      {[true, false].map((answer) => (
        <button
          key={String(answer)}
          type="button"
          className="btn"
          aria-pressed={value === answer}
          onClick={() => onChange(answer)}
        >
          {tr(answer ? "feedback.yes" : "feedback.no")}
        </button>
      ))}
    </fieldset>
  );
}

/** Two short questions. Only what the person actually answered is sent. */
export default function Feedback({ feature }: { feature: FeedbackFeature }) {
  const { tr } = useLanguage();
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [understood, setUnderstood] = useState<boolean | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  if (status === "sent") {
    return (
      <p role="status" className="border-t border-rule py-5 text-sm">
        {tr("feedback.thanks")}
      </p>
    );
  }

  const send = async () => {
    if (helpful === null) return;
    setStatus("sending");
    try {
      await postFeedback({ feature, helpful, ...(understood === null ? {} : { understood }) });
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <div className="no-print space-y-3 border-t border-rule py-5">
      <YesNo question="feedback.title" value={helpful} onChange={setHelpful} />
      {helpful !== null && (
        <>
          <YesNo question="feedback.understood" hint="feedback.optional" value={understood} onChange={setUnderstood} />
          <button type="button" className="btn" disabled={status === "sending"} onClick={send}>
            {tr(status === "sending" ? "feedback.sending" : "feedback.send")}
          </button>
        </>
      )}
      {status === "failed" && (
        <p role="alert" className="text-sm text-alert">
          {tr("feedback.failed")}
        </p>
      )}
    </div>
  );
}
