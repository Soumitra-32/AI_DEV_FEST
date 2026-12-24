<div align="center">

<img src="docs/assets/logo.svg" alt="Shonchoy Copilot logo: a clay savings pot with a coin going in" width="112" height="112">

# Shonchoy Copilot · সঞ্চয় Copilot

**A Bangla-first money coach. It reads a mobile wallet's history and answers three questions:<br>where did my money go, will it last, and how much can I really save?**

[![CI](https://github.com/Soumitra-32/AI_DEV_FEST/actions/workflows/ci.yml/badge.svg)](https://github.com/Soumitra-32/AI_DEV_FEST/actions/workflows/ci.yml)
![Next.js 15](https://img.shields.io/badge/Next.js-15-24593f)
![FastAPI](https://img.shields.io/badge/FastAPI-0.142-24593f)
![Python 3.12](https://img.shields.io/badge/Python-3.12-24593f)
[![MIT License](https://img.shields.io/badge/License-MIT-24593f)](./LICENSE)

[**Open the live app**](https://shonchoy-copilot.vercel.app/forecast) · [Project report](./REPORT.md) · [User research](./docs/USER_RESEARCH.md) · [Responsible AI](./docs/RESPONSIBLE_AI.md)

AI DEV FEST 2026 · DIU CPC × upay · Track 03: Customer Innovation & Financial Independence

</div>

![The home screen: the amount that is safe to spend, the expected balance for 14 days, and what the money is needed for](docs/assets/screen-home.png)

> The live app needs no login. It runs on a free server that sleeps when idle, so if a
> screen says it could not load, wait a moment and press **Try again**.

## Contents

[Why it exists](#why-it-exists) · [What it does](#what-it-does) · [Results](#results) · [How it works](#how-it-works) · [Quick start](#quick-start) · [Configuration](#configuration) · [Testing](#testing) · [Deployment](#deployment) · [Documentation](#documentation) · [Privacy and limits](#privacy-and-limits)

## Why it exists

Three problems came up again and again in 10 short interviews with low-income earners,
gig and garment workers, shop owners, remittance receivers and a student:

| Problem | What the app does about it |
|---|---|
| **Fees add up unseen.** Cashing out costs about ৳18.50 per ৳1,000 (2020 rate). | Shows the fees paid in taka and what app transfers could have saved |
| **Income is uneven.** Nobody could say what they would have on day 20. | Forecasts the balance for 14 days and marks the tight days |
| **Transaction lists are hard to read.** | Explains them in plain Bangla or English, by text or voice |

Sources, method and limits are in [`docs/USER_RESEARCH.md`](./docs/USER_RESEARCH.md).

## What it does

| Screen | What you get |
|---|---|
| **Home** | What is safe to spend, the last 30 days, and a box to ask in your own words, typed or spoken |
| **Forecast** | The balance for each of the next 14 days with a tested range, tight days, and what moved the estimate |
| **Savings** | Whether a goal fits your real surplus, what to reduce, delay or switch, and the cost of doing nothing |
| **Spending** | Spending by category, cash-out fees, and payments that are unusual *for you* |
| **Tips** | Suggestions drawn from your own transactions |
| **Money health** | Five everyday habits scored by published rules, weakest first |
| **Consistency** | How regular your months look: Building, Steady or Strong. Never a credit score |
| **How we test** | Every model result, including the targets we missed |

Everything works in Bangla and English, in light and dark, and on a phone.

<table>
  <tr>
    <td width="64%"><img src="docs/assets/screen-forecast-dark.png" alt="The 14-day forecast in dark colours, with the likely range around the expected balance"></td>
    <td width="18%"><img src="docs/assets/screen-home-bn-phone.png" alt="The home screen in Bangla on a phone"></td>
    <td width="18%"><img src="docs/assets/screen-forecast-bn-phone.png" alt="The forecast in Bangla on a phone, in dark colours"></td>
  </tr>
</table>

## Results

Measured on 75 simulated people the models never trained on.

| What | Result | Compared with |
|---|---|---|
| 14-day spending forecast, average error | **৳2,503** | ৳6,108 for a past average (59% less) |
| 14-day net forecast, average error | **৳3,098** | ৳14,334 for a past average (78% less) |
| Real balance inside the forecast range | **80%** | target 80% |
| Unusual payments | **82%** of flags right, **68%** caught | 8% and 17% for a fixed taka limit |
| Savings goals the planner said yes to | **65 of 86** held | 88 of 149 for the average month |
| Consistency level (AUC, 0.5 is guessing) | **0.84** | 0.69 for the best single input |

**Where it falls short**

- **Fairness misses our 15% target.** 46 of 133 group comparisons are outside it. The
  forecast serves students and remittance receivers worst. We do not claim the models are
  group-fair.
- **Nearly half of unusually large payments are missed.**
- **Single-day spending is hard to predict:** only 7% better than a past average.
- **The planner is cautious.** It turned down 126 goals that were within reach.
- **All data is simulated.** Real people may give different results.

Full tables and method: [`REPORT.md`](./REPORT.md).

## How it works

```mermaid
flowchart LR
  W["Web app<br/>Next.js · TypeScript"] -->|REST / JSON| A["API<br/>FastAPI"]
  A --> D[("Simulated ledger<br/>SQLite")]
  A --> M["Models<br/>forecast · range<br/>unusual payments · consistency"]
  A --> R["Rules<br/>savings plan · fees<br/>money health"]
  D --> M
  D --> R
  M --> V["Wording<br/>templates or optional LLM"]
  R --> V
  V --> G["Checks<br/>figures · banned claims"]
  G --> A
```

Figures come from the models and rules, never from the language model. An LLM only words
the answer, and any answer holding a figure it was not given is replaced by a template. The
app works fully with no LLM key.

| Part | Built with |
|---|---|
| Web | Next.js 15, React 19, TypeScript, Tailwind CSS 4, Recharts |
| API | Python 3.12, FastAPI, Pydantic, SQLite |
| Forecast and range | LightGBM, with SHAP for the reasons |
| Unusual payments | Own rarity model, against each person's own past |
| Consistency | Logistic regression (scikit-learn) |
| Wording | Templates, or any OpenAI-compatible provider with two backups |
| Voice | The browser's Web Speech API |
| Hosting | Vercel (web), Render (API), GitHub Actions (CI) |

<details>
<summary><b>API endpoints</b></summary>

| Endpoint | Purpose |
|---|---|
| `GET /overview` | The 30-day summary behind Home and Spending |
| `POST /forecast` | 14-day forecast; `window: "month_end"` starts at the 28th |
| `POST /savings-plan` | Checks a goal and lists the trade-offs |
| `GET /goal-templates` | Common goals to start from |
| `POST /parse-goal` | Finds the goal in a typed or spoken sentence |
| `POST /chat-explain` | Answers a question about the person's money |
| `POST /anomalies` | Unusual payments and cash-out fees |
| `POST /credit-readiness` | Consistency level, for education only |
| `GET /health-coach` | Money health and its five habits |
| `GET /tips` | Tips from the person's own transactions |
| `GET /metrics` | Model results and fairness |
| `POST /feedback`, `POST /events` | Whether advice was useful, without personal data |
| `GET /health`, `GET /me` | Service status, and the demo user |

Interactive docs are at `/docs` on the API host.

</details>

<details>
<summary><b>Project structure</b></summary>

```text
.
├── backend/
│   ├── app/            FastAPI app: routers, services, schemas, config
│   ├── data/           synthetic generator + config.yaml (fixed seeds)
│   ├── ml/             training, evaluation, committed artifacts/
│   ├── genai/          LLM client (multi-provider) + template fallback
│   ├── rules/          domain rules (fee switcher, pressure days)
│   ├── scripts/        generate_data, seed_demo_user, train_all, security_probe
│   └── tests/          pytest suite
├── web/                Next.js 15 App Router frontend (TypeScript, Tailwind)
├── docs/               evidence: logic chain, audits, data assumptions, runbooks
├── render.yaml         one-click Render blueprint
├── docker-compose.yml  local API + web
└── Makefile            api / web / test / train shortcuts
```

</details>

## Quick start

You need **Python 3.12** (3.10 or later works), **Node.js 22.12+** and Git. No GPU, paid
service or outside database.

**1. Start the API**

```bash
git clone https://github.com/Soumitra-32/AI_DEV_FEST.git
cd AI_DEV_FEST

python3 -m venv .venv
source .venv/bin/activate                  # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
cp .env.example .env                       # then set DEMO_AUTH_TOKEN to any random text

python backend/scripts/generate_data.py    # simulated transactions
python backend/scripts/seed_demo_user.py   # the demo user, Rahim
python -m uvicorn backend.app.main:app --reload --port 8000
```

**2. Start the web app**, in a second terminal

```bash
cd web
npm install
cp .env.local.example .env.local           # use the same token as in .env
npm run dev
```

Open <http://localhost:3000>. The API docs are at <http://localhost:8000/docs>.

**Or use Docker** for both: `docker compose up --build`

The trained models are in the repository. Run `python backend/scripts/train_all.py` only
after changing the data, inputs or model settings. `make api`, `make web`, `make test` and
`make train` are shortcuts.

## Configuration

Only four settings are required. The rest have working defaults.

| Setting | Where | Value |
|---|---|---|
| `DEMO_AUTH_TOKEN` | `.env` | Any random text. The API refuses to start on the placeholder |
| `CORS_ORIGINS` | `.env` | The web app's address, without a trailing slash |
| `NEXT_PUBLIC_API_URL` | `web/.env.local` | The API's address, without a trailing slash |
| `NEXT_PUBLIC_DEMO_TOKEN` | `web/.env.local` | The same text as `DEMO_AUTH_TOKEN` |

`NEXT_PUBLIC_` values are built into the page and visible to anyone, so never put a real
secret there. Changing one needs a new build.

<details>
<summary><b>All API settings</b></summary>

| Variable | Required? | Purpose | Example / Default |
|---|---|---|---|
| `PORT` | No | API server port | `8000` |
| `DEMO_AUTH_TOKEN` | **Yes** | Secret token that maps a request to the demo user. The API **refuses to start** on a placeholder value. Mirror the exact same string in Vercel as `NEXT_PUBLIC_DEMO_TOKEN`. | `your-random-token-here` |
| `CORS_ORIGINS` | **Yes** | Comma-separated allow-list of browser origins. Must contain your frontend origin (no trailing slash). | `http://localhost:3000,http://127.0.0.1:3000,https://shonchoy-copilot.vercel.app` |
| `TRUST_PROXY_HEADERS` | No | `true` only behind a proxy that sets `X-Forwarded-For` itself (Render does), so request limits apply per visitor. | `false` |
| `CORS_ALLOW_LAN` | No | Set to `1` to allow all origins (LAN/mobile testing only). Never use in production. | unset |
| `DATABASE_PATH` | No | Path to the SQLite database | `backend/data/shonchoy.db` |
| `ARTIFACT_DIR` | No | Where trained model artifacts live | `backend/ml/artifacts` |
| `LLM_API_KEY` | No | Primary OpenAI-compatible key | `""` → template fallback |
| `LLM_BASE_URL` | No | LLM endpoint base | `https://api.openai.com/v1` |
| `LLM_MODEL` | No | LLM model id | `gpt-4o-mini` |
| `LLM_TIMEOUT_SECONDS` | No | Per-request LLM timeout | `8` |
| `LLM_BACKUP_API_KEY_1` / `_2` | No | Independent fallback providers, tried in order | `""` |
| `LLM_BACKUP_BASE_URL_1` / `_2` | No | Fallback provider base URLs (may differ from primary) | `""` |
| `LLM_BACKUP_MODEL_1` / `_2` | No | Fallback provider model ids | `""` |
| `FEATURE_SIGNAL` | No | Toggle the Consistency Signal page | `true` |
| `FEATURE_METRICS` | No | Toggle the metrics evaluation endpoint | `true` |
| `FEATURE_FORECAST` / `FEATURE_SAVINGS_PLAN` / `FEATURE_ANOMALIES` / `FEATURE_HEALTH_COACH` / `FEATURE_FEEDBACK` / `FEATURE_GOAL_TEMPLATES` / `FEATURE_TIPS` / `FEATURE_LLM` | No | Per-module switches, no redeploy needed | `true` |
| `FEEDBACK_SALT` | No | Salt used to anonymise feedback records | `shonchoy-feedback-v1` |
| `ALLOW_DEFAULT_TOKEN` | No | `1` bypasses the placeholder-token boot guard. **Local use only — never set in production.** | unset |

</details>

<details>
<summary><b>All web settings</b></summary>

| Variable | Required? | Purpose | Value |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | **Yes** | Backend API base URL. **No trailing slash** — a trailing slash produces `//path` and every request 404s. | Local: `http://localhost:8000` · Prod: `https://shonchoy-copilot-api.onrender.com` |
| `NEXT_PUBLIC_DEMO_TOKEN` | **Yes** | Demo token sent as the `X-Demo-Token` header. Must be **identical** to the backend's `DEMO_AUTH_TOKEN`. | Same value as `DEMO_AUTH_TOKEN` |

</details>

## Testing

```bash
python -m pytest backend/tests -q                                      # API, models, safety rules
cd web && npm run typecheck && npm run lint && npm run test:coverage   # web app
python backend/scripts/security_probe.py                               # needs the API running
```

GitHub Actions runs the backend tests, the web build, a live check of the API and a Docker
build on every push and pull request.

<details>
<summary><b>Check each feature by hand</b></summary>

| Feature | How to verify |
|---|---|
| Safe to spend | Home page — the headline amount and a bar of what the balance is needed for; `/forecast` shows the subtraction behind it |
| Cash-flow forecast | `/forecast` — balance with its range; press any of the 14 days for its figures; open "All days in one table"; then the drivers |
| Month-end pressure | `/forecast?window=month_end`, or "From month end (the 28th)" on `/forecast` |
| Savings plan | `/plan` — enter a goal or pick a common one, compare what can be saved with what it needs, save it, then record a deposit and undo it |
| Anomalies & fee switcher | `/spending` — the total split by category, the agent-to-app saving, how many payments were checked and any that stood out |
| Tips | `/tips` — try, finish or hide a tip; the choice survives a reload |
| Money health | `/health` — score on a line from Fragile to Strong, points earned and lost for five habits, and where to act on the weakest |
| Consistency signal | `/signal` — level, what raised or lowered it, and "This is not a loan eligibility decision" |
| Model metrics | `/metrics` — three targets marked met or missed, models vs simple rules, the forecast range, every fairness comparison and the goal test |
| Voice goal input | Home page → press **Speak**, say e.g. *"৬ মাসে ৩০ হাজার টাকা জমাতে চাই"*, check the words, press **Ask**, then **Check this goal** |
| Bilingual UI | Press **English** or **বাংলা** (foot of the left menu, or top of the screen on a phone); all pages follow |
| Light and dark | Press the moon or sun beside it; until then the app follows the device |

</details>

## Deployment

The web app runs on Vercel and the API on Render, at
`https://shonchoy-copilot-api.onrender.com`. Deploy the API first, then give Vercel its address.

<details>
<summary><b>API on Render</b></summary>

[`render.yaml`](./render.yaml) holds the whole setup.

1. Connect your GitHub repository to Render.
2. Render detects `render.yaml` automatically.
3. Build command installs dependencies and seeds the deterministic dataset:
   ```bash
   pip install -r backend/requirements.txt && python backend/scripts/generate_data.py && python backend/scripts/seed_demo_user.py
   ```
4. Start command:
   ```bash
   python -m uvicorn backend.app.main:app --host 0.0.0.0 --port $PORT
   ```
5. Set environment variables `DEMO_AUTH_TOKEN` and `CORS_ORIGINS` (pointing to your Vercel URL).

</details>

<details>
<summary><b>Web app on Vercel</b></summary>

1. Import the repository in Vercel and set the root directory to `web`.
2. Configure Environment Variables:
   - `NEXT_PUBLIC_API_URL`: Your deployed Render backend URL (e.g. `https://shonchoy-copilot-api.onrender.com`).
   - `NEXT_PUBLIC_DEMO_TOKEN`: Same token configured in Render.
3. Deploy.

</details>

<details>
<summary><b>Check a deployment</b></summary>

```bash
curl https://shonchoy-copilot-api.onrender.com/health
curl -H "X-Demo-Token: <token>" https://shonchoy-copilot-api.onrender.com/me
```

`/health` is public; `/me` returns 403 when the token is wrong. `"llm": false` is normal
without an API key.

</details>

<details>
<summary><b>Troubleshooting</b></summary>

| Symptom | Fix |
|---|---|
| `ECONNREFUSED :8000` | start uvicorn (see Run & Build) |
| "We could not load this." on every screen | check `NEXT_PUBLIC_API_URL`, then redeploy |
| Every web request 404s | `NEXT_PUBLIC_API_URL` has a trailing slash → `//path`; remove it |
| 401/403 from the web app | Vercel token ≠ Render token; make both identical |
| CORS error in console | add the exact Vercel origin to `CORS_ORIGINS`, redeploy Render |
| Boot fails on placeholder token | set `DEMO_AUTH_TOKEN` in the Render dashboard |
| First request slow / `source: template` | free instance waking from idle, or no LLM key — both expected |

</details>

The full runbook is [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

## Documentation

| Document | Covers |
|---|---|
| [`REPORT.md`](./REPORT.md) | The project report, with all results |
| [`docs/USER_RESEARCH.md`](./docs/USER_RESEARCH.md) | Interviews, personas and cited figures |
| [`docs/LOGIC_CHAIN.md`](./docs/LOGIC_CHAIN.md) | How each answer is worked out |
| [`docs/RESPONSIBLE_AI.md`](./docs/RESPONSIBLE_AI.md) | Fairness, explanations and safety rules |
| [`docs/CUSTOMER_IMPACT.md`](./docs/CUSTOMER_IMPACT.md) | How usefulness is measured |
| [`docs/DATA_ASSUMPTIONS.md`](./docs/DATA_ASSUMPTIONS.md) | How the data is simulated, and its limits |
| [`docs/ML_AUDIT_REPORT.md`](./docs/ML_AUDIT_REPORT.md) | An earlier audit of the models |
| [`docs/ARCHITECTURE_AUDIT.md`](./docs/ARCHITECTURE_AUDIT.md) | Architecture review and risks |
| [`docs/SCALE_PLAN.md`](./docs/SCALE_PLAN.md) | The path to production |
| [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) | Deployment runbook |
| [`docs/web-glossary.md`](./docs/web-glossary.md) | Every screen's wording in both languages |

## Privacy and limits

- **No real customer data.** All 501 people and about 176,000 transactions are generated.
- **It never moves money** and never gives a loan decision, approval or credit score.
- **Logs hold no personal data:** only method, path, status and time. Feedback carries a
  salted hash in place of the user id.
- **It is a demo.** Before real use the models need real, consented data and a new
  fairness check.

## License

[MIT](./LICENSE). Built for AI DEV FEST 2026.
