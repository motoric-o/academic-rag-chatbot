"""Compare the numbers in an answer with the passages it cites.

A wrong credit count, date or fee is the costliest mistake in a regulation answer, and it needs
no second model to notice. Limits: it does not see a right number used for the wrong thing, and
a number the model worked out itself (8 + 3) is reported because no passage states it.
"""

from __future__ import annotations

import re
from collections.abc import Iterator

UNITS = {
    "nol": 0, "satu": 1, "dua": 2, "tiga": 3, "empat": 4, "lima": 5, "enam": 6, "tujuh": 7,
    "delapan": 8, "sembilan": 9, "sepuluh": 10, "sebelas": 11, "seratus": 100,
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8,
    "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15, "twenty": 20, "thirty": 30,
}
SCALE = {"ribu": 1e3, "thousand": 1e3, "juta": 1e6, "million": 1e6}
_words = "|".join(UNITS)
NUMBER = re.compile(
    # Codes such as IN270 and S1 are names, not amounts.
    rf"(?<![\w.,])(?:(?P<digits>\d+(?:[.,]\d+)*)|(?P<word>{_words})\b"
    rf"(?:\s+(?P<tens>belas|puluh)\b(?:\s+(?P<rest>{_words})\b)?)?)"
    r"(?:\s*(?P<scale>ribu|juta|thousand|million)\b)?",
    re.IGNORECASE,
)
LIST_NUMBER = re.compile(r"(?m)^\s*\d+[.)]\s")
MARKER = re.compile(r"\[\d+\]")


def _digits(text: str) -> float:
    if re.fullmatch(r"\d{1,3}(?:[.,]\d{3})+", text):
        return float(re.sub(r"[.,]", "", text))
    whole, *rest = re.split(r"[.,]", text)
    return float(f"{whole}.{rest[0]}") if len(rest) == 1 else float(whole)


def numbers(text: str) -> Iterator[tuple[str, float]]:
    for match in NUMBER.finditer(text):
        if match["digits"]:
            value = _digits(match["digits"])
        else:
            value = float(UNITS[match["word"].lower()])
            if match["tens"]:
                rest = UNITS[match["rest"].lower()] if match["rest"] else 0
                value = value + 10 if match["tens"].lower() == "belas" else value * 10 + rest
        if match["scale"]:
            value *= SCALE[match["scale"].lower()]
        yield " ".join(match[0].split()), value


def check_numbers(answer: str, evidence: str) -> tuple[int, list[str]]:
    """Return how many numbers were checked, and those that the evidence does not contain."""
    known = {value for _, value in numbers(evidence)}
    claims = {
        text: value
        for text, value in numbers(LIST_NUMBER.sub("", MARKER.sub("", answer)))
        # "satu" is usually an article: "salah satu", "one of".
        if text.lower() not in ("satu", "one")
    }
    return len(claims), [text for text, value in claims.items() if value not in known]
