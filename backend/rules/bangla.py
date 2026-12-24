"""Bangla number formatting shared by every module that writes Bangla copy."""

from __future__ import annotations

_DIGITS = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")


def digits(text: str) -> str:
    """The same text with Latin digits written as Bangla ones."""
    return text.translate(_DIGITS)
