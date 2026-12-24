# Shonchoy Copilot: words and screens (web)

What the web app calls things, in Bangla and English, and what each screen shows.
The app keeps every sentence as a `[Bangla, English]` pair in
[`web/src/lib/messages.ts`](../web/src/lib/messages.ts), and names for the codes the
API sends in [`web/src/lib/labels.ts`](../web/src/lib/labels.ts). If this file and
those two disagree, the code is right and this file needs an edit.

## How the app speaks

- Bangla comes first; English is one press away, and every screen has both.
- Bangla uses Bangla digits and **আপনি**.
- Plain words and whole sentences, as a good accountant would say them: not a bank
  circular, not a text message.
- A figure is never shown as more certain than it is. An estimate is called an
  estimate, and an assumption is called an assumption.

These are fixed and must survive any rewording:

| What must stay clear | How the app says it (English) |
|---|---|
| The data is made up | "Demo: these transactions are made up, not from a real account." |
| The app never moves money or decides on loans | "This is information only. It is not a loan or financial decision, and this app never moves money." |
| A forecast is not a promise | "An estimate from your past transactions, not a promise." |
| A yes to a goal is not a promise | "A yes is not a promise: in our tests, some plans did not hold." |
| Money health is not a credit score | "A reading out of 100 from five habits. It is not a credit score." |
| The cash-out fee rate is the demo's own | "… at a 1.85% fee (the rate assumed in this demo)." |
| What a cheaper channel saves is not measured | "… the share that would is an assumption, not a measured result." |

## Technical term to shown words

| Technical term | Bangla | English |
|---|---|---|
| LightGBM forecast model | আমাদের মডেল | Our model |
| Trailing average, fixed threshold (baselines) | সাধারণ নিয়ম | Simple rule |
| Mean absolute error | গড় ভুল, টাকায় | Average error in taka |
| Prediction interval (P10 to P90) | যে সীমায় থাকার কথা | Likely range |
| Lower edge of that range | সাবধানি হিসাবে সবচেয়ে কম ব্যালেন্স | Lowest cautious balance |
| Safe-to-spend amount | নিশ্চিন্তে খরচ করতে পারেন | Safe to spend |
| Safety buffer (three days of spending) | নিরাপত্তার জন্য রাখা | Safety buffer |
| Pressure day | টানের দিন | Tight day |
| SHAP drivers of the forecast | মডেল যা দেখে খরচ অনুমান করেছে | What moved the spending estimate |
| Payment flagged as rare for the person | অস্বাভাবিক পেমেন্ট | Unusual payment |
| Precision | যা ধরেছে তার মধ্যে সত্যি | Flags that were right |
| Recall | সত্যিকারের কতটা ধরেছে | Real cases caught |
| F1 | দুটো মিলিয়ে (F1) | Both combined (F1) |
| ROC-AUC | আলাদা করার ক্ষমতা (AUC, ০.৫ = আন্দাজ) | Telling them apart (AUC, 0.5 = guessing) |
| Consistency band (logistic regression) | ধারাবাহিকতার ধাপ | Consistency level |
| Contribution to that band | ধাপ বাড়িয়েছে / ধাপ কমিয়েছে | Raised it / Lowered it |
| Monthly surplus after the buffer | মাসে জমাতে পারবেন | You can save each month |
| Trade-offs: reduce, delay, switch | লক্ষ্য কমান / সময় বাড়ান / খরচ কমান | Aim lower / Take longer / Spend less |
| Do-nothing cost | কিছু না বদলালে | Change nothing |
| Provenance: explanation, assumption | কারণ / যা ধরে নিয়েছি | Why / What we assumed |
| Answer written by the LLM | এআই লিখেছে; সংখ্যাগুলো আপনার লেনদেন থেকে | Written by AI, using figures from your transactions |
| Answer from the template fallback | আপনার লেনদেন থেকে হিসাব করা | Worked out from your transactions |
| Fairness slice outside the target | সীমার বাইরে | Outside |
| The same, but no larger than luck | সীমার বাইরে, কাকতালীয় হতে পারে | Outside, may be luck |

F1 and AUC keep their names, next to the plain words, on **How we test** only: that
screen is for people checking the work.

## What each screen shows

Titles give the answer, so they change with the data. The examples are the demo
user's.

| Screen | Menu name | Example title | What is on it |
|---|---|---|---|
| `/` | হোম / Home | "You have room to spend until 14 July" | Safe to spend, a small balance chart, a bar of what the balance is needed for, the question box with voice, the savings goal, and where the last 30 days' income went |
| `/forecast` | পূর্বাভাস / Forecast | "No tight days in sight until 14 July" | Balance chart with its likely range, how safe to spend is worked out, 14 days to press for their figures, the same days in a folded table, what moved the estimate, and how far off it can be |
| `/plan` | সঞ্চয় / Savings | "Savings goal" | Amount and months, a yes or "Not yet", what can be saved and what the goal needs as two bars on one scale, the options, the saved goal with its deposits, and starting points |
| `/spending` | খরচ / Spending | "Biggest cost: Cash-outs" | Total spent as one bar split by category, cash-out fees against app transfer, and unusual payments |
| `/tips` | পরামর্শ / Tips | "Tips for you" | One tip in front, the rest folded, each with its reason; try, finish, put aside or undo |
| `/health` | আর্থিক স্বাস্থ্য / Money health | "Money health: Steady" | The score on a line from Fragile to Strong, points earned and lost for five habits, and what each habit rests on, weakest first |
| `/signal` | ধারাবাহিকতা / Consistency | "Consistency: Strong" | The level on three steps, bars for what raised or lowered it, and what to do next |
| `/metrics` | যাচাই / How we test | "How we test this" | Three targets marked met or missed, the forecast and its range against a simple rule, all fairness comparisons, the goal test, and use of the app |

On a laptop the menu runs down the left side, on a tablet across the top. On a phone the first four screens sit
in a bar at the bottom and the rest are under **আরও / More**. The language and
colour buttons are at the foot of the menu, or at the top on a phone.

## Look

Colours, type sizes and corner radii are defined once, in
[`web/src/app/globals.css`](../web/src/app/globals.css). Change them there, not in a
screen.

- The logo is a clay savings pot (মাটির ব্যাংক) with a coin going in, and the forecast
  line across it. It is drawn in `web/src/components/Logo.tsx`, `web/src/app/icon.svg`
  and `docs/assets/logo.svg`; change all three together, and `apple-icon.png` with them.
- A warm grey page with plain white cards, one level deep, and hairlines between rows.
- One typeface, Anek Bangla, for both languages. Bangla text is set slightly larger,
  with more room between lines, because its letters sit taller.
- Large figures, and thick bars split into parts. Every part is named with its amount
  beside the bar, so nothing depends on telling colours apart.
- Each category or habit keeps its colour on every screen. Green marks what can be
  pressed and what is good; the alert red and amber are used only for warnings.
- Light and dark colours. The app follows the device until someone presses the
  button, then remembers the choice on that device.

## Checking for technical terms

Every shown sentence is in two files, so checking them covers the whole app:

```bash
grep -nEi "LightGBM|Isolation Forest|Logistic|ROC|RMSE|SHAP|payload|schema|provenance" \
  web/src/lib/messages.ts web/src/lib/labels.ts
```

This prints nothing. Sentences the API sends (tips, reasons and answers) are written
in `backend/rules` and `backend/genai` and need their own check.

Earlier versions of this file recorded reader checks of older wording. None of those
sentences is in the app now, so the checks were removed. **The current wording has not
been tested with readers.**
