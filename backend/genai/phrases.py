"""One sentence per rule outcome, in Bangla and English.

The rules layer returns a code and its numbers; this module is the only place on
the server that turns them into words. It replaces English prose that the web
app used to translate back with regular expressions, which broke silently
whenever a sentence changed.
"""

from __future__ import annotations

from datetime import date
from typing import Any, Literal, Mapping

from backend.rules import bangla

Language = Literal["bn", "en"]


def money(amount: float, language: Language) -> str:
    text = f"৳{round(float(amount)):,}"
    return bangla.digits(text) if language == "bn" else text


def _number(value: float, language: Language) -> str:
    text = f"{float(value):g}"
    return bangla.digits(text) if language == "bn" else text


def _pick(language: Language, bn: str, en: str) -> str:
    return bn if language == "bn" else en


_CATEGORY_BN: Mapping[str, str] = {
    "cash_out": "ক্যাশ-আউট",
    "mobile_topup": "মোবাইল রিচার্জ",
    "food": "খাবার",
    "utilities": "বিল",
    "transport": "যাতায়াত",
    "family_transfer": "পরিবারকে পাঠানো",
    "sales": "বিক্রি",
    "remittance": "রেমিট্যান্স",
    "salary": "বেতন",
    "wage": "মজুরি",
    "gig_payout": "কাজের আয়",
}

_WEEKDAY_BN: Mapping[str, str] = {
    "Monday": "সোমবার",
    "Tuesday": "মঙ্গলবার",
    "Wednesday": "বুধবার",
    "Thursday": "বৃহস্পতিবার",
    "Friday": "শুক্রবার",
    "Saturday": "শনিবার",
    "Sunday": "রবিবার",
}

_MONTH: tuple[tuple[str, str], ...] = (
    ("জানুয়ারি", "January"), ("ফেব্রুয়ারি", "February"), ("মার্চ", "March"),
    ("এপ্রিল", "April"), ("মে", "May"), ("জুন", "June"),
    ("জুলাই", "July"), ("আগস্ট", "August"), ("সেপ্টেম্বর", "September"),
    ("অক্টোবর", "October"), ("নভেম্বর", "November"), ("ডিসেম্বর", "December"),
)

_BAND_BN: Mapping[str, str] = {
    "Strong": "শক্তিশালী",
    "Steady": "স্থিতিশীল",
    "Building": "গড়ার পথে",
    "Fragile": "দুর্বল",
}

_CHANNEL_BN: Mapping[str, str] = {"app transfer": "অ্যাপ ট্রান্সফার", "Bangla QR payment": "বাংলা কিউআর"}


def category(key: str, language: Language) -> str:
    return _pick(language, _CATEGORY_BN.get(key, key), key.replace("_", " "))


def weekday(name: str, language: Language) -> str:
    return _pick(language, _WEEKDAY_BN[name], name)


def band(name: str, language: Language) -> str:
    return _pick(language, _BAND_BN.get(name, name), name)


def channel(label: str, language: Language) -> str:
    return _pick(language, _CHANNEL_BN.get(label, label), label)


def day_month(value: date | str, language: Language) -> str:
    """``2025-06-29`` as "29 June" / "২৯ জুন"."""
    parsed = value if isinstance(value, date) else date.fromisoformat(str(value)[:10])
    name_bn, name_en = _MONTH[parsed.month - 1]
    return _pick(language, f"{bangla.digits(str(parsed.day))} {name_bn}", f"{parsed.day} {name_en}")


def trade_off(option: Mapping[str, Any], language: Language) -> str:
    """Describe one solver option from its ``kind``, ``code`` and numbers."""
    kind, code = option["kind"], option["code"]
    if code == "no_room":
        if kind == "smaller_goal":
            return _pick(
                language,
                "বাফার রাখার পর মাসে জমানোর মতো টাকা থাকে না, তাই ছোট লক্ষ্যও এখন সম্ভব নয়।",
                "After the buffer nothing is left to save each month, so a smaller goal does not fit either.",
            )
        return _pick(
            language,
            "সময় বাড়ালে লাভ হবে না — আগে মাসিক খরচ থেকে কিছু টাকা বাঁচাতে হবে।",
            "Taking longer does not help until some monthly cash is freed up.",
        )
    if code == "fits":
        return _pick(
            language,
            "লক্ষ্যটি এখনকার হিসাবেই সম্ভব, কিছু বদলাতে হবে না।",
            "The goal already fits, so nothing needs to change.",
        )
    if code == "reduce_to":
        months, goal = _number(option["months"], language), money(option["goal_bdt"], language)
        return _pick(
            language, f"{months} মাসই রাখুন, লক্ষ্য {goal} করুন।", f"Keep {months} months and aim for {goal}."
        )
    if code == "extend_to":
        months, goal = _number(option["months"], language), money(option["goal_bdt"], language)
        return _pick(
            language, f"{goal} লক্ষ্যই রাখুন, সময় {months} মাস করুন।", f"Keep the {goal} goal and take {months} months."
        )
    if code == "free_up":
        gap = money(option["gap_bdt"], language)
        return _pick(
            language,
            f"মাসে আরও {gap} বাঁচান, যেমন ক্যাশ-আউট কমিয়ে।",
            f"Free up {gap} more a month, for example with fewer cash-outs.",
        )
    if code == "keep_paying":
        fee = money(option["gap_bdt"], language)
        return _pick(language, f"কিছু না বদলালে মাসে প্রায় {fee} ফি যাবে।", f"Change nothing and keep paying about {fee} a month in fees.")
    raise ValueError(f"no wording for trade-off {kind}/{code}")


def anomaly_reason(code: str, params: Mapping[str, Any], language: Language) -> str:
    """Why one payment stood out against this user's own history."""
    if code == "possible_splitting":
        return _pick(
            language,
            f"{money(params['cap_bdt'], language)} সীমার কাছাকাছি একই রকম লেনদেন অল্প সময়ে আবার হয়েছে।",
            f"A similar payment just under the {money(params['cap_bdt'], language)} incentive cap came shortly "
            "before — potential transaction splitting under Payment & Settlement Systems Act, 2024 monitoring.",
        )
    if code == "large_merchant_payment":
        return _pick(
            language,
            f"দোকানে {money(params['amount_bdt'], language)} — আপনার স্বাভাবিক পেমেন্টের চেয়ে অনেক বড়।",
            f"A merchant payment of {money(params['amount_bdt'], language)}, far above your usual size — flagged "
            "for unauthorised cash-out review (statutory QR anti-misuse monitoring).",
        )
    if code == "rapid_repeat":
        minutes = _number(params["minutes"], language)
        return _pick(
            language,
            f"{minutes} মিনিট আগে ঠিক একই পরিমাণ টাকা একই কাজে গেছে।",
            f"The same amount went out for the same thing {minutes} minutes earlier.",
        )
    clock = params.get("clock", "")
    shown = bangla.digits(clock) if language == "bn" else clock
    if code == "off_hours":
        return _pick(
            language,
            f"{shown} টায় হয়েছে, যা আপনার স্বাভাবিক সময়ের বাইরে।",
            f"It happened at {shown}, outside your usual hours.",
        )
    if code == "large_amount":
        ratio = _number(round(float(params["ratio"]), 1), language)
        return _pick(
            language,
            f"এই ধরনের পেমেন্টে আপনার স্বাভাবিকের প্রায় {ratio} গুণ।",
            f"About {ratio}x what you usually pay for this kind of thing.",
        )
    if code == "above_fixed_limit":
        return _pick(
            language,
            "বেশিরভাগ মানুষের পেমেন্টের তুলনায় টাকার অঙ্কটা বড়।",
            "A large amount compared with most people's payments.",
        )
    raise ValueError(f"no wording for anomaly reason {code}")


#: Feature -> (Bangla, English) sentence; ``{value}`` is the user's own number.
_TRIGGERS: Mapping[str, tuple[str, str]] = {
    "cash_out_count_per_month": ("মাসে {value} বার ক্যাশ-আউট করেন", "you cash out {value} times a month"),
    "cash_out_share_of_outflow": ("খরচের {value} ক্যাশ হয়ে বেরোয়", "{value} of your spending leaves as cash"),
    "cash_out_volume_per_month_bdt": ("মাসে গড়ে {value} ক্যাশ-আউট করেন", "you cash out {value} a month on average"),
    "fee_share_of_income": ("আয়ের {value} ফিতে যায়", "fees take {value} of your income"),
    "fee_per_month_bdt": ("মাসে গড়ে {value} ফি দেন", "you pay {value} a month in fees on average"),
    "shortfall_days_per_month": ("মাসে {value} দিন টাকা কম পড়ে", "you run short {value} days a month"),
    "month_end_spend_ratio": ("মাস শেষে খরচ {value} গুণ হয়", "you spend {value}x as much at month end"),
    "weekend_spend_ratio": ("সপ্তাহান্তে খরচ {value} গুণ হয়", "you spend {value}x as much at weekends"),
    "income_cv": ("আয় মাসে মাসে ওঠানামা করে", "your income changes from month to month"),
    "income_days_per_month": ("মাসে {value} দিন আয় আসে", "income arrives on {value} days a month"),
    "spend_cv": ("খরচ মাসে মাসে ওঠানামা করে", "your spending changes from month to month"),
    "balance_mean_bdt": ("গড় ব্যালেন্স {value}", "your average balance is {value}"),
    "balance_min_bdt": ("সবচেয়ে কম ব্যালেন্স ছিল {value}", "your lowest balance was {value}"),
    "months_observed": ("{value} মাসের লেনদেন দেখা হয়েছে", "{value} months of your history were read"),
    "income_mean_bdt": ("গড় মাসিক আয় {value}", "your average monthly income is {value}"),
    "spend_mean_bdt": ("গড় মাসিক খরচ {value}", "your average monthly spending is {value}"),
    "balance_volatility": ("ব্যালেন্স বেশ ওঠানামা করে", "your balance moves around a lot"),
}


def tip_trigger(feature: str, observed: float, language: Language) -> str:
    """Why a tip was chosen, said with the user's own number instead of the rule."""
    sentences = _TRIGGERS.get(feature)
    if sentences is None:
        return _pick(language, "আপনার লেনদেনের ধরন থেকে বাছাই করা", "chosen from your transaction pattern")
    if feature.endswith("_bdt"):
        value = money(observed, language)
    elif "_share_" in feature:
        value = f"{_number(round(observed * 100, 1), language)}%"
    else:
        value = _number(round(observed, 1), language)
    return _pick(language, *sentences).format(value=value)
