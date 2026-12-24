"use client";

import type { FeedbackFeature } from "@/lib/api-types";
import Feedback from "./Feedback";
import { useLanguage } from "./Language";

/** What closes a screen: a short question about it, and what this app is not. */
export default function PageEnd({ feature }: { feature?: FeedbackFeature }) {
  const { tr } = useLanguage();
  return (
    <div className="mt-6 space-y-4">
      {feature && <Feedback feature={feature} />}
      <p className="text-sm text-muted">{tr("app.notADecision")}</p>
    </div>
  );
}
