# Responsible AI — Shonchoy Copilot

Maps to `plan.txt` §10 (guideline §14). Every claim below is implemented in
code and covered by tests; measured numbers live in `REPORT.md` §§4–7.

## Privacy

- Synthetic data only (`backend/scripts/generate_data.py`, assumptions in
  `docs/DATA_ASSUMPTIONS.md`). No real PII exists anywhere: no NID, phone,
  or password fields in the schema.
- Request logs and feedback store carry provider labels / hashed ids only —
  never user ids or message text.

## Explainability

- Forecast: TreeSHAP top drivers, shown as "What moved the spending estimate"
  (`backend/ml/explain.py`, `POST /forecast`).
- Anomaly: the deviating behavior feature vs the user's own norm
  (`POST /anomalies`).
- Consistency signal: closed-form SHAP top-3 factors (`POST /credit-readiness`).
- Savings plan: rule trace — surplus, buffer, arithmetic step by step.
- Tips: the behavior flag that triggered each tip.
- API answers separate Prediction / Assumption / Explanation
  (`docs/LOGIC_CHAIN.md`). On the forecast, savings and money health screens a
  fold, "How this was worked out", gives the assumptions behind the figures.

## Fairness

- Gaps computed on 800 simulated people used for nothing else, across persona, district, income band
  (`backend/ml/fairness.py`, `REPORT.md` §6).
- The 15% gap target is missed: 46 of 133 comparisons are outside it, 28 of them by
  more than luck would explain, and the How we test screen lists every one. The
  forecast serves students and remittance receivers worst, and consistency levels
  still differ by occupation. Payment flags are inside the limit for every group.
- Consistency is judged among people paid at the same rhythm, read from their own
  transactions and never from their occupation.
- Re-run on real people before any release.

## Security

- Prompt-injection defense: user text classified into whitelisted intents;
  free text reaching the model travels only as an inert
  `user_text_untrusted` field, never as an instruction; system/user roles
  separated (`backend/rules/guardrails.py`, `backend/genai/prompts.py`).
- Access control: `user_id` comes from the demo token, never the request
  body (`backend/app/deps.py`); 401/403 enforced; SQLite opened read-only.
- Validation (Pydantic), 20 req/min chat rate limit, banned-output filter
  (both languages), number grounding with template fallback.
- Live black-box probe: `backend/scripts/security_probe.py` — 34/34 passed;
  full `pytest backend/tests` suite green in CI.

## Human oversight & transparency

- Reduce / delay / switch suggestions only. No upsell, no loan push.
- Do-nothing option with cost on every plan; user confirms everything.
- Consistency signal is an educational band (Building / Steady / Strong)
  with a "not a lending decision" banner — never a score, never used for
  approve/deny, no auto-transfer anywhere.
