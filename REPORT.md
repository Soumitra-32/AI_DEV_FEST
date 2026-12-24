# Shonchoy Copilot — Project Report
**AI DEV FEST 2026 · DIU CPC × upay · Track 03: Customer Innovation & Financial Independence**
**API version 0.7.0 · All numbers measured, none invented (see §8 for method).**

## 1. Problem statement (guideline §10 template)

For cash-dependent, irregular-income upay users, month-end cash shortfalls and
repeated avoidable cash-out fees cause missed savings goals, borrowing stress,
and lost money every month. We built Shonchoy Copilot, a Bangla-first AI
financial coach that uses transaction history to forecast cash flow, detect
avoidable spending, and generate a feasible savings plan, with success measured
by (a) taka saved in avoidable fees, (b) shortfall days avoided, (c) savings-goal


## 1.5 Problem validation (user research) — why this problem matters

The problem is not inferred only from data; it is grounded in the voices of the
people the product serves. We conducted **10 short interviews** (25–35 min each,
pseudonyms, verbal consent) with the four target segments: low-income earners,
gig workers, garment workers, and small shop owners, plus 2 remittance
receivers and 1 student.

### The three pain clusters

**1. Fee burden — "the invisible tax on small balances."** Every cash-out of
≤৳1,000 carries an agent fee that is a high proportion of the withdrawn amount.
Participants knew fees were "high" but could not quantify them. Digital-wallet
adoption is high (74.05M bKash customers by end-2023, GSMA 2024), but low
financial literacy and fear keep many from switching agents.

> *"Every time I take ৳500 out, the agent takes ৳10. It feels like I am paying a
> tax. My friends say 'digital is safer' but we do not know how to use the app."*
> — Rafika, garment worker, Dhaka

**2. Cash-flow volatility — "I am fine on payday, desperate on the 12th."** Income
is irregular for all four segments: garment manufacturing is seasonal (bigger
piece-rates in peak months), gig riders fluctuate with weather/fuel, shop sales
cluster on Fridays/Sundays, wage labour depends on daily work availability.
In Bangladesh, agricultural income falls sharply in the pre-harvest `monga`
season (World Bank WP-4923, Khandker 2009). Participants with regular wages
still lacked **any** way to see a 14-day pressure day before it happened.

> *"Sales come on Friday and Sunday only. The rest of the month I borrow just to
> keep the shop open. I never know how much I will have on day 20."*
> — Tanvir, small shop owner, Chittagong

**3. Financial literacy — "I read it but I do not understand it."** Participants
could read Bangla, but could not read a raw transaction list or a fee table. Only
~2 in 10 adults in Bangladesh can name more than one financial concept (Global
Findex-style knowledge score); 60% of the unbanked say they need help to use bank
accounts (World Bank Global Findex 2021, via BIGD). The single barrier most often
cited: **cost and distance** of financial services.

> *"I keep money at home. I do not trust the numbers, and I cannot read a long
> transaction list. Please just tell me in Bangla what happened."*
> — Mariam, garment worker, Narayanganj

### What changed because of these interviews

| Change | Driver (participant quote above) |
|--------|----------------------------------|
| Fee Switcher (`POST /anomalies`) | Rafika — taka-per-month cost of agent vs app |
| 14-day forecast with pressure-day highlight | Tanvir — "never know how much I will have on day 20" |
| Savings plan with safety buffer + trade-offs | Karim — "every plan I made was too big and I gave up in two months" |
| Bangla-first plain-language narrative | Mariam — "just tell me in Bangla what happened" |
| Voice goal input (web speech) | Aysha, Tista — cannot read a screen or parse an English prompt |
| Do-nothing counterfactual | Nadia — "I need to see the risk before it happens" |
| Cohort fairness audit (133 slices) | Jasmine + team — gaps hidden when averaged away |

### One-page persona & journey map

A one-page persona & journey map is included in
[`docs/USER_RESEARCH.md`](./docs/USER_RESEARCH.md) §4. It shows where the pain
occurs along a representative journey (today's cash→app journey of "Rahim", a
32-year-old Dhaka daily-wage earner), which feature maps to each pain point, and
how the product changes the trajectory from guessing to planning.

### Cited figures (Bangladesh)

All figures are externally verified:

| Dimension | Cited figure | Source |
|-----------|-------------|--------|
| Fee burden | ৳18.50 per tk1,000 (~1.85%); Nagad app floor ৳9.99/tk1,000 | BSS/ TBS, 17 Oct 2020 |
| Mobile money scale | bKash 74.05M customers, 364,165 agents, 793,642 merchants (end 2023); 12.82% of global accounts; 18% YoY growth | GSMA State of the Industry 2024 |
| Cash-flow volatility | Pre-harvest `monga` season income collapse documented by World Bank (WP-4923, Khandker 2009) | World Bank |
| Account ownership | 43.3% adults (2024); women 33.3% vs men 53.5%; poorest 40% 35.5% | World Bank Global Findex 2025 (FINOBSERVATORY) |
| Financial literacy | ≈2 in 10 adults know more than one financial concept; 53% account ownership 2021; +26 pp mobile-money growth 2014→2017 | World Bank Global Findex 2021; BIGD seminar 15 Jan 2023 |

hit-rate, and (d) forecast MAE vs baseline.

## 2. What we built

Next.js Bangla/English app with voice, backed by FastAPI. Flow: transactions
explained → health/coach → 14-day forecast with pressure days → savings plan
with trade-offs → fee-switch suggestion → behavior-triggered tips →
consistency signal (band, never a score) → do-nothing comparison. Voice on the
home page turns spoken Bangla into words to check, then into a goal + months
(`POST /parse-goal`) that one press takes to a computed plan. What each screen
shows is listed in [`docs/web-glossary.md`](./docs/web-glossary.md).

Live endpoints: `GET /health`, `GET /me`, `POST /forecast`,
`POST /savings-plan`, `POST /anomalies`, `POST /credit-readiness`,
`POST /chat-explain`, `POST /parse-goal`.

## 3. Data (synthetic, privacy by design)

Fully synthetic SQLite dataset (`backend/scripts/generate_data.py`, assumptions
in `docs/DATA_ASSUMPTIONS.md`): **501 users × 6 months, 176,416 transactions**,
split by user 70/15/15 (350 train / 75 val / 75 test) plus 1 demo user (Rahim,
excluded from every evaluation). 4,946 injected anomalies (2.80%) with ground
truth in a separate table. Documented assumptions: 1.85% cash-out fee
(simulation rate, not official upay pricing), 0% app-transfer alternative,
month-end pressure for selected personas, ~2–3% anomalies in 3 types. No real
PII anywhere; request logs carry provider labels only.

## 4. Model results (held-out TEST users, demo excluded)

### 4.1 Cash-flow forecast — LightGBM vs baselines (14-day horizon, 75 test users)

Headline = 14-day totals, the figures on the **How we test** screen
(`backend/ml/artifacts/metrics.json`), complete windows only (truncated windows are dropped, so every total covers 14 days):

| Flow | Model MAE | Seasonal-naive MAE | Trailing-avg MAE | Improvement vs best |
|---|---|---|---|---|
| Inflow | 2,028.97 | 15,243.86 | 11,083.37 | **+81.7%** |
| Outflow | 2,503.44 | 11,468.80 | 6,108.47 | **+59.0%** |
| Net | 3,097.91 | 21,421.81 | 14,333.65 | **+78.4%** |

Target (plan §4): ≥15% better than the best baseline on every flow — **met on
all three** (`target_met: true`, 145,950 scored cells = 10,425 complete
windows × 14).

**A scoring fault was fixed.** Earlier reports scored 7,851 windows. Any window
holding a day without a transaction was treated as missing data and dropped, which
removed 32% of the validation windows, and most of them for students (62%) and
remittance receivers (55%). A quiet day now counts as zero, so these figures cannot
be compared with the ones published before.

**Old and new on the same people.** Both versions scored on the same 2,625 windows
from the 75 test users, quiet days included (average error, BDT):

| | Previous model | This model | Change |
|---|---|---|---|
| Inflow, 14 days | 2,380 | 2,028 | −15% |
| Outflow, 14 days | 2,665 | 2,512 | −6% |
| Net, 14 days | 3,343 | 3,086 | −8% |
| Inflow, single day | 832 | 488 | −41% |
| Outflow, single day | 822 | 792 | −4% |
| Running balance, average over the window | 3,475 | 2,853 | −18% |

The test people have now been scored twice: once for the first round of changes and
once after the income cycle, even spending days and the changes in 4.2 and 4.3 were
added. Every choice was made on other people, but a second look is still a second look.

What changed:

- **Paydays.** Someone paid on the same dates each month gets their income on those
  dates, but only if their own past shows it fits better than their weekday pattern
  (`backend/ml/paydays.py`). This is where the daily and running-balance gains come from.
- **Income on a fixed cycle.** Money that arrives every 30 days, as remittances and
  student allowances do here, never falls on the same date twice. Once three payments
  show a steady gap, the next one is counted on its own day (`backend/ml/habits.py`).
- **Even spending days.** Spending used to follow each person's weekday averages.
  There is no weekday pattern in this data, so that only added noise. Weekdays are
  now used only for people whose own last four weeks they explain better.
- **Same dates in earlier months** and long-run averages are now inputs, and every
  taka input is measured against the person's own spending, so one pattern is learned
  for small and large wallets.
- **Net is inflow minus outflow minus usual fees.** The separate net model was no
  more accurate (validation: 3,300 against 3,239) and could contradict the other two,
  so it was removed.

**Remaining weak spot:** single-day *outflow* beats the best baseline by only
+6.7% (model MAE 793 vs 850). Which day someone spends on is close to random in
this data: on validation users, knowing the exact 14-day total in advance would
still leave an error of about 730, against 737 for this model.

**When the model is set aside:** the app serves a person's own 28-day average only
if, on their own earlier fortnights, it missed by less than 80% of the model's miss.
The previous check compared signed errors, which cancel out over a pay cycle. In a
validation run it replaced the model in 71% of forecasts and nearly doubled the error
of what they were shown (6,445 against 3,360). On the test users, over 225 forecasts,
the error in the net figure the app shows fell from 6,494 to 2,851 (measured before
the income cycle was added). The choice is disclosed
(`net_source: "anchor"`).

### 4.2 Unusual payments — rarity model vs fixed-threshold rule

27,606 test transactions, 793 injected anomalies. The cut-off is the one with the
best F1 on validation users. The model asks how rare a payment is for that person:
its size against the top of their usual range for the same kind of payment, how soon it repeats an identical
payment, and the hour. Its reason on screen is the signal that raised the flag.

| Metric | This model | Previous (isolation forest) | Fixed rule (global cutoff ৳2,487) |
|---|---|---|---|
| Precision | **81.75** | 26.72 | 7.85 |
| Recall | **68.35** | 55.49 | 16.90 |
| F1 | **74.45** | 36.07 | 10.72 |
| AUC | **0.8780** | 0.8392 | 0.6122 |

Recall by injected type (the plan §4 claim, as arithmetic):

| Type (count) | This model | Previous | Fixed rule |
|---|---|---|---|
| Rapid repeats (372) | **65.32** | 61.56 | 6.99 |
| Unusual time (167) | **100.00** | 95.21 | 4.79 |
| Unusually large (254) | **51.97** | 20.47 | 39.37 |

Honest reading: about one flag in five or six is an ordinary payment, against three in
four before. Comparing with the top of someone's usual range instead of the middle
raised the share of large payments caught from 47% to 52%, and lowered precision from
83.3 to 81.8. About a third of the unusual payments are still missed, and nearly half of
the large ones, because a payment four times someone's usual size is often within
their normal range. On validation users even a model trained on the answers caught
only about 55% of them. The perfect score on unusual hours says more about the data than
the model: nobody ordinary in it pays between midnight and 5am. Without the hour
signal precision is 80.13 and recall 47.29, which is the safer guide to real wallets.

### 4.3 Consistency signal — LogisticRegression, AUC on held-out users

| Metric | Model | Baseline: fee share of income alone |
|---|---|---|
| AUC (75 test users, 44% positive rate) | **0.8377** | 0.6926 |

Guessing gets 0.5; the previous version got 0.7864. Each person is now measured against
people paid at the same rhythm (steady monthly, uneven monthly, weekly, most days), and
each rhythm has its own cut-offs. One scale for everyone read how people are paid as how
consistent they are.

Educational band only (Building / Steady / Strong) with top-3 SHAP factors and
"This is not a loan eligibility decision" beside the level. Labels come from a latent
stability variable + noise + shocks, never from the feature formula
(anti-circularity, plan §5).

## 5. Impact simulation (synthetic data; adoption is an assumption)

Fee math follows the generator rate: 1.85% on cash-outs, 0% app-transfer
alternative. Measured on all 493 simulated users with cash-outs: mean fee
**৳222.25/month** on mean cash-out volume ৳12,013.63; Rahim pays **৳335.58**.
Potential saving at assumed adoption: **৳44–111/month** (20–50% of 222.25).
Adoption is an assumption, not a measurement — labeled as such everywhere it
appears, including the app's own fee card. The **How we test** screen measures the
75 test users only, so its figures are a little lower: ৳210.06 if every cash-out
moved, ৳42–105 at 20–50%.

Goal backtest (75 test users). The app's own planner is asked at the end of
March and of April for goals of 2%, 5% and 10% of monthly income, and judged on
the two months that follow:

| Goal, share of income | Within reach | Planner: held of said yes | Average month, no buffer |
|---|---|---|---|
| 2% | 91 of 150 | 37 of 48 | 50 of 77 |
| 5% | 61 of 150 | 22 of 28 | 30 of 52 |
| 10% | 39 of 150 | 6 of 10 | 8 of 20 |
| All | 191 of 450 | 65 of 86 | 88 of 149 |

About three in four yes answers held, on these users and on the 425 training and
validation users alike (476 of 626, 76%, against 47% for a random yes). The
planner still turned down 126 goals that were within reach.

The 3-day safety buffer is set aside once and spread over the plan. Taking it out
of every month, as before, was more reliable (132 of 157 on training and
validation, 84%) but said yes to only 11% of the goals within reach, against 40%
now. Nobody in the simulated data was trying to save, so this shows whether the
money was there, not whether a plan helps someone save.

An earlier version of this test asked everyone to save three months of spending
in six months, which almost nobody in the data could do, and used its own formula
instead of the app's planner. Its result (0 of 5) said nothing about the planner.

## 6. Fairness (plan §10: no group worse than 15% relative gap)

Headline first: **the forecast model beats the best baseline in all 9
persona/income groups** (+54.7% to +88.2% improvement, complete windows).
Raw MAE differs widely across groups, but MAE scales with money moved —
salaried users' MAE (3,442) is ~1.6× daily-wage users' (2,156) because their
flows are larger, not because the model serves them worse.

| Persona (test users) | Net MAE | Improvement vs best baseline |
|---|---|---|
| daily_wage (16) | 2,156.36 | +62.6% |
| gig_rider (9) | 2,184.73 | +54.7% |
| remittance_receiver (4) | 5,784.67 | +82.5% |
| salaried (19) | 3,441.96 | +88.2% |
| shopkeeper (23) | 3,664.84 | +61.8% |
| student (4) | 1,337.97 | +84.5% |

| Income band (test users) | Net MAE | Improvement vs best baseline |
|---|---|---|
| high (14) | 3,865.79 | +73.9% |
| low (31) | 2,300.08 | +80.1% |
| mid (30) | 3,564.00 | +79.0% |

**The 15% target is missed.** The **How we test** screen shows the full audit: 46 of
133 comparisons are outside it, the largest gap is 127%, and 28 of the 46 are larger
than luck would explain.

How the audit is measured changed, so these counts cannot be set beside the 46 of 72
published before:

- It uses 800 people generated only for this check. With the 75 test users most groups
  held about ten people, and luck alone gave gaps well over 15%.
- A forecast error is a share of the money a person moves, not taka. Someone who earns
  twice as much has about twice the taka error from an equally good forecast. The taka
  error stays beside it.
- A group is compared with the best group of the same kind. Before, a district was
  compared with the best single occupation, which no mixed district can match.
- The true share of unusual payments is no longer counted as a comparison. It
  describes the data, not the model.
- A gap says whether it is larger than 95% of those seen when the same people's group
  labels are shuffled. The verdict ignores this: over 15% is a miss either way.

The old and new models under the new rules, on the same 800 people. Payment flags are
left out because the previous flag model was not re-run on them:

| 114 comparisons | Previous models | These models |
|---|---|---|
| Outside 15% | 47 | 46 |
| Of those, larger than luck | 32 | 28 |
| Largest gap in forecast error | 131% | 127% |
| Largest gap in consistency levels | 80% | 66% |

Under the old rules, on the same 75 test users as before, the count goes from 46 to
39 of 72, and the largest gap stays at 131%.

So the models are only a little more even than before. What remains is mostly:

- **Students and remittance receivers.** The 14-day net error is 41% and 38% of the
  money they move, against 18–23% for the other occupations. A few large payments make
  up most of their money, and their timing is hard to foresee.
- **Consistency levels.** "Strong" goes to 52% of remittance receivers and 22% of daily
  wage workers.
- **Payment flags** are within the limit for every group.

On the 75 test users, flag rates are 2.2%–2.9% across occupations (max absolute gap
0.7pp), 1.7%–2.9% across districts (1.2pp) and 2.2%–2.6% across income bands (0.4pp).

This demo does not clear the 15% bar and we do not claim it. Required follow-up:
re-run the audit on real people before any release (governance gate, §9).

## 7. Responsible AI & security (guideline §14)

- **Privacy:** synthetic data only; `/me` returns the token owner's demo
  profile; no NID/phone/password fields exist.
- **Access control:** `user_id` comes from the demo token, never the body
  (IDOR probed: `user_id` in body ignored); 401/403 enforced; SQLite opened
  read-only; `check_same_thread=False` so parallel frontend calls never 500
  (30/30 under burst, was 3/30).
- **Prompt injection:** user text is classified into a whitelist. Free text
  that reaches the model travels only as an inert `user_text_untrusted`
  JSON field (never an instruction); 10 EN+BN injection payloads sink to
  the safe `unknown` template.
- **Banned output:** loan/urgency/guarantee/promo/lending/score filters screen
  every answer in both languages; refusals and banners survive the filter.
- **Number grounding:** every figure in LLM output is checked against the
  structured context; failures fall back to templates (observed live).
- **Human oversight & transparency:** reduce/delay/switch only, do-nothing
  option with cost, user confirms everything; the API separates
  Prediction/Assumption/Explanation, and the forecast, savings and money health
  screens fold the assumptions under "How this was worked out". No lending, approve/deny, or auto-transfer anywhere.
- **Live black-box probe:** `backend/scripts/security_probe.py` —
  **34/34 passed** (auth ×5, injection ×10, banned-output ×6, grounding ×2,
  validation ×9, rate-limit, privacy).
- **Unit tests:** full suite green in CI (`pytest backend/tests`, backend-test job).

## 8. How to reproduce every number

```bash
backend/.venv/bin/python backend/scripts/generate_data.py   # dataset
backend/.venv/bin/python backend/scripts/train_all.py       # §4.1 + §4.3 -> ml/artifacts/metrics.json
backend/.venv/bin/python backend/scripts/compute_report_metrics.py  # §4.2 + §5 + §6
backend/.venv/bin/python -m pytest backend/tests -q         # full suite, green in CI
backend/.venv/bin/python backend/scripts/security_probe.py  # 34 checks (needs server up)
```

Model IDs and keys used for the LLM verbalizer are listed in `.env.example`
(failover pool: Groq → Gemini → OpenRouter-free → template). The LLM is not
given computation tasks: its output is rejected when it contains a number
absent from the computed context, so wording cannot introduce new figures.

## 9. Scale path (guideline §13)

Competition → technical/business review → controlled validation on governed,
anonymized upay data → POC → pilot. Real transaction fields map to our schema
through an adapter; endpoints stay the same. With real data: consent,
minimization, RBAC, audit logs, retrain, drift + fairness re-checks, and the
LLM layer moves to a bank-approved provider. No revenue is claimed from
upsell — value is engagement, trust, and lower support load.
