"""Chat-explain endpoint (Phase 4): the Inclusive Assistant's brain.

Thin by design, same shape as the other routers: auth -> rate limit -> classify
-> context -> verbalize -> frozen schema. Every interesting decision lives in a
module that can be tested without HTTP:

* ``genai.intent`` classifies the message -- LLM first, keyword rules as the
  fallback -- and ``rules.guardrails`` owns the whitelist it must land inside
  plus the banned-output filter;
* ``services.explain_service`` builds the structured context from the tested
  services (never from the request body);
* ``genai.explain`` runs the model, checks its output, and falls back to
  ``genai.fallback`` templates.

Security properties this router is responsible for:

* the ``user_id`` comes from the token, never from the body, so one user cannot
  ask about another's transactions;
* the client's ``intent`` hint is **ignored** -- the server always classifies for
  itself, because trusting a client-supplied intent is how a prompt-injection
  attempt would get to choose its own context;
* the message is length-bounded by the schema and rate-limited per client;
* nothing user-written is logged.
"""
from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends

from backend.genai import explain as genai_explain
from backend.genai import fallback
from backend.genai import intent as genai_intent

from ..config import Settings, get_settings
from ..deps import CurrentUser
from ..rate_limit import chat_limiter
from ..schemas import ExplainRequest, ExplainResponse, Provenance
from ..services import explain_service

router = APIRouter(tags=["chat-explain"])


def _provenance(outcome: Any, language: str) -> Provenance:
    """Prediction / Assumption / Explanation for the answer card itself."""
    source = "llm" if outcome.used_llm else "template"
    if language == "bn":
        if outcome.used_llm:
            prediction = "এআই পরামর্শক দ্বারা লেনদেনের তথ্য বিশ্লেষণ করে উত্তর তৈরি করা হয়েছে।"
            assumption = "পরামর্শে শুধুমাত্র আপনার সংরক্ষিত খতিয়ানের সঠিক হিসাব ও নিয়ম ব্যবহার করা হয়েছে।"
        else:
            prediction = "আপনার লেনদেনের নির্ভরযোগ্য খতিয়ান হিসাবের ভিত্তিতে পরামর্শটি সাজানো।"
            assumption = "আপনার পূর্বের লেনদেন ও ক্যাশ-আউট তথ্যের নির্ভুল পরিসংখ্যান ব্যবহার করা হয়েছে।"
        explanation = "এই পরামর্শের প্রতিটি সংখ্যা ও হিসাব আপনার নিজস্ব লেনদেনের ইতিহাস থেকে প্রাপ্ত।"
    else:
        if outcome.used_llm:
            prediction = "Personalized financial guidance generated from your verified transaction history."
            assumption = "Only figures validated by our financial ledger and models are included."
        else:
            prediction = "Verified guidance calculated directly from your transaction ledger."
            assumption = "Calculated from your past transactions and verified spending patterns."
        explanation = "Every figure in this recommendation is derived directly from your personal transaction history."
    return Provenance(
        prediction=prediction, assumption=assumption, explanation=explanation, source=source
    )


def _missing_goal_provenance(language: str) -> Provenance:
    """Why the assistant asked back instead of answering."""
    if language == "bn":
        return Provenance(
            prediction="হিসাবের আগে আরও একটি তথ্য দরকার।",
            assumption="লক্ষ্যের টাকা ও সময়, দুটোই আপনার লেখা থেকে নেওয়া হয়।",
            explanation="অনুমান করা সংখ্যা দিয়ে কখনো পরিকল্পনা করা হয় না।",
            source="rule",
        )
    return Provenance(
        prediction="I need one more detail before solving the plan.",
        assumption="A goal amount and a horizon, both read from your message.",
        explanation="The solver never runs on a guessed number.",
        source="rule",
    )


@router.post(
    "/chat-explain",
    response_model=ExplainResponse,
    dependencies=[Depends(chat_limiter)],
    summary="Explain my money in Bangla or English",
)
def chat_explain(
    body: ExplainRequest,
    user_id: CurrentUser,
    settings: Annotated[Settings, Depends(get_settings)],
) -> ExplainResponse:
    """Answer one whitelisted question about the caller's own money."""
    language = body.language

    # The server always classifies; ``body.intent`` is a UI hint only. The LLM
    # classifier (use 3) runs first when it is enabled, and both the model and the
    # keyword classifier are re-checked against the whitelist here.
    decision = genai_intent.understand(
        body.message,
        settings=settings,
        language=language,
    )
    intent = decision.intent

    if intent == "unknown":
        # Off-intent or injection-shaped: safe template, no context loaded and
        # no model call.
        outcome = genai_explain.refusal_outcome(language)
        return ExplainResponse(
            intent="unknown",
            answer_bn=outcome.answer_bn,
            answer_en=outcome.answer_en,
            bullets_bn=outcome.bullets_bn,
            bullets_en=outcome.bullets_en,
            source="template",
            blocked=False,
            provenance=_provenance(outcome, language),
        )

    goal_bdt: float | None = None
    months: int | None = None
    goal = decision.goal
    if intent == "savings_plan":
        if not goal.is_complete:
            # Ask for the missing half instead of inventing a horizon: the
            # solver must never run on a guessed number. ``intent`` is echoed back
            # rather than hardcoded, so a follow-up keeps the user's own question.
            bn = fallback.missing_goal_prompt(goal, "bn")
            en = fallback.missing_goal_prompt(goal, "en")
            return ExplainResponse(
                intent=intent,
                answer_bn=bn.answer,
                answer_en=en.answer,
                bullets_bn=list(bn.bullets),
                bullets_en=list(en.bullets),
                source="template",
                blocked=False,
                provenance=_missing_goal_provenance(language),
            )
        goal_bdt, months = goal.goal_bdt, goal.months
    elif intent == "tradeoffs":
        # "What are my options?" asks about options we already produced, so it
        # uses the demo goal rather than demanding one the user never named.
        goal_bdt = goal.goal_bdt
        months = goal.months

    context = explain_service.build_context(
        user_id,
        intent,
        db_path=settings.db_path,
        goal_bdt=goal_bdt,
        months=months,
    )
    outcome = genai_explain.verbalize(
        intent,
        context,
        language=language,
        user_text=body.message,
        settings=settings,
    )
    return ExplainResponse(
        intent=intent,  # type: ignore[arg-type]  # narrowed by the whitelist above
        answer_bn=outcome.answer_bn,
        answer_en=outcome.answer_en,
        bullets_bn=outcome.bullets_bn,
        bullets_en=outcome.bullets_en,
        source=outcome.source,  # type: ignore[arg-type]  # "template" | "llm"
        blocked=outcome.blocked,
        provenance=_provenance(outcome, language),
    )

