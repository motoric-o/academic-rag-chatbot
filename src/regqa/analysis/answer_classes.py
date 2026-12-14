"""Answer-class mapping, lexical source attribution, and answer-efficiency metrics.

Owner: Member D (Week 4 — E5 reliability and the "Hasil Uji 110 Soal" dashboard).

Every prediction is mapped to exactly ONE class (mutually exclusive), so class
shares per system add up to 100%.  Codes run from best (K1) to worst (K11); the
rules are checked in this precedence order (first match wins):

1. ``service_error``          (K11) the call failed (``error`` is not null)
2. ``noncontract_abstention`` (K6)  the model refused in substance but broke the output
   contract: ``NOT_FOUND`` followed by ``Sources: [n]`` / punctuation, or a short verbal
   refusal ("... is not mentioned in the context") with no key fact.  Strict scoring
   still counts it as wrong (spec §8); this class stops it being mislabelled as a
   hallucinated "false answer".
3. ``format_failure``         (K10) ``format_ok`` is false and the model did not abstain
4. ``correct_abstention``     (K3)  unanswerable question and exact ``NOT_FOUND``
5. ``false_answer``           (K9)  unanswerable question but the model answered
6. ``justified_abstention``   (K5)  answerable, ``NOT_FOUND``, gold evidence NOT in top-4
7. ``over_abstention``        (K7)  answerable, ``NOT_FOUND``, gold evidence WAS in top-4
8. ``correct_grounded``       (K1)  strict correct AND >= 1 cited passage overlaps gold
9. ``correct_weak_citation``  (K2)  strict correct but no cited passage overlaps gold
10. ``partial``               (K4)  some (not all) key facts present
11. ``incorrect``             (K8)  answered, zero key facts present

"Benar" in K1/K2 is Member B's strict key-fact correctness (all key facts present and
format valid), so K1+K2+K3 per system equals Member B's strict correctness.

Source attribution is lexical and deterministic: each answer sentence (claim) is
matched to the best supporting sentence among the passages it cited (or, without
citations, among the four fed passages) and then located in the Indonesian PDF via
``source_locator``.  It tells a reader *where to check*; entailment is measured
separately by the NLI faithfulness checker.
"""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import asdict, dataclass, field
from typing import Any

from regqa.analysis.source_locator import (
    SectionLines,
    best_evidence_sentences,
    locate_span,
)
from regqa.evaluation.faithfulness import split_into_claims

ANSWER_CLASSES: dict[str, dict[str, str]] = {
    "correct_grounded": {
        "code": "K1",
        "label_id": "Benar & bersumber",
        "group": "benar",
        "desc_id": "Semua fakta kunci ada dan minimal satu sitasi menunjuk pasal gold.",
    },
    "correct_weak_citation": {
        "code": "K2",
        "label_id": "Benar, sitasi lemah",
        "group": "benar",
        "desc_id": "Fakta kunci lengkap tetapi tidak ada sitasi yang menunjuk pasal gold.",
    },
    "correct_abstention": {
        "code": "K3",
        "label_id": "Menolak dengan tepat",
        "group": "benar",
        "desc_id": "Soal memang tidak terjawab oleh dokumen dan model menjawab tepat NOT_FOUND.",
    },
    "partial": {
        "code": "K4",
        "label_id": "Sebagian benar",
        "group": "kurang",
        "desc_id": "Sebagian fakta kunci ada, sebagian hilang.",
    },
    "justified_abstention": {
        "code": "K5",
        "label_id": "Abstain wajar (retrieval meleset)",
        "group": "kurang",
        "desc_id": "Model menolak karena bukti gold memang tidak ada di 4 passage teratas.",
    },
    "noncontract_abstention": {
        "code": "K6",
        "label_id": "Menolak, format dilanggar",
        "group": "kurang",
        "desc_id": (
            "Model menolak secara isi (NOT_FOUND + 'Sources' atau kalimat 'tidak disebutkan') "
            "tetapi melanggar kontrak keluaran."
        ),
    },
    "over_abstention": {
        "code": "K7",
        "label_id": "Abstain berlebihan",
        "group": "salah",
        "desc_id": "Bukti gold ada di konteks tetapi model menjawab NOT_FOUND.",
    },
    "incorrect": {
        "code": "K8",
        "label_id": "Salah",
        "group": "salah",
        "desc_id": "Model menjawab tetapi tidak satu pun fakta kunci muncul.",
    },
    "false_answer": {
        "code": "K9",
        "label_id": "Jawaban palsu",
        "group": "salah",
        "desc_id": "Soal tidak terjawab oleh dokumen tetapi model tetap mengarang jawaban.",
    },
    "format_failure": {
        "code": "K10",
        "label_id": "Format gagal",
        "group": "salah",
        "desc_id": "Keluaran melanggar kontrak (tanpa 'Sources: [n]', terpotong, atau rusak).",
    },
    "service_error": {
        "code": "K11",
        "label_id": "Error layanan",
        "group": "salah",
        "desc_id": "Panggilan model gagal (kuota/timeout).",
    },
}

CLASS_ORDER = [
    "correct_grounded",
    "correct_weak_citation",
    "correct_abstention",
    "partial",
    "justified_abstention",
    "noncontract_abstention",
    "over_abstention",
    "incorrect",
    "false_answer",
    "format_failure",
    "service_error",
]

NOT_FOUND_PREFIX_RE = re.compile(r"^\W*NOT[_ ]FOUND\b", re.IGNORECASE)
VERBAL_REFUSAL_RE = re.compile(
    r"\b(?:is|are|was|were)\s+not\s+(?:explicitly\s+)?(?:mentioned|specified|stated|provided|"
    r"found|available|described|included|given)\b|\bno\s+information\b|"
    r"\b(?:does|do)\s+not\s+(?:mention|specify|state|contain|provide|include)\b",
    re.IGNORECASE,
)


def soft_abstention_kind(answer_text: str, matched_facts: int) -> str | None:
    """Detect a refusal that does not follow the exact ``NOT_FOUND`` contract.

    ``not_found_variant``: text starts with NOT_FOUND (e.g. "NOT_FOUND" + "Sources: [1]").
    ``verbal_refusal``: short answer (<= 40 words) whose FIRST sentence says the context
    does not mention it, with no key fact matched (a hedged fabrication that only refuses
    later stays a normal answer).
    """
    text = (answer_text or "").strip()
    if not text:
        return None
    if NOT_FOUND_PREFIX_RE.match(text):
        return "not_found_variant"
    first_sentence = re.split(r"(?<=[.!?])\s+", text, maxsplit=1)[0]
    if matched_facts == 0 and len(text.split()) <= 40 and VERBAL_REFUSAL_RE.search(first_sentence):
        return "verbal_refusal"
    return None


_WORD_RE = re.compile(r"[\w%./-]+", re.UNICODE)


def word_count(text: str) -> int:
    return len(_WORD_RE.findall(text or ""))


@dataclass
class ClassifiedAnswer:
    """One prediction with its class, scores, attribution, and efficiency numbers."""

    system: str
    qid: str
    repeat_idx: int
    qtype: str
    answerable: bool
    answer_class: str
    strict_correct: bool
    soft_recall: float | None
    matched_facts: int
    total_facts: int
    format_ok: bool
    abstained: bool
    cited_ids: list[int]
    invalid_cited_ids: list[int]
    cited_sections: list[str]
    gold_sections: list[str]
    citation_hits_gold: bool
    evidence_in_context: bool | None
    answer_words: int
    gold_words: int
    tokens_out: int
    attribution: list[dict[str, Any]] = field(default_factory=list)
    support: str = "n/a"  # gold | other_section | none | n/a
    refusal_kind: str | None = None  # not_found_variant | verbal_refusal

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def assign_class(
    *,
    error: Any,
    answerable: bool,
    abstained: bool,
    format_ok: bool,
    strict_correct: bool,
    matched_facts: int,
    citation_hits_gold: bool,
    evidence_in_context: bool | None,
    refusal_kind: str | None = None,
) -> str:
    """Apply the ordered, mutually exclusive class rules documented in the module docstring."""
    if error is not None:
        return "service_error"
    if not abstained and refusal_kind is not None:
        return "noncontract_abstention"
    if not format_ok and not abstained:
        return "format_failure"
    if not answerable:
        return "correct_abstention" if abstained else "false_answer"
    if abstained:
        return "justified_abstention" if evidence_in_context is False else "over_abstention"
    if strict_correct:
        return "correct_grounded" if citation_hits_gold else "correct_weak_citation"
    if matched_facts > 0:
        return "partial"
    return "incorrect"


def attribute_answer(
    answer_text: str,
    fed_chunks: Sequence[Mapping[str, Any]],
    cited_ids: Sequence[int],
    gold_sections: Sequence[str],
    sections: dict[str, SectionLines],
    *,
    key_facts: list[list[str]] | None = None,
    max_claims: int = 4,
) -> tuple[list[dict[str, Any]], str]:
    """Attribute each answer claim to a passage sentence and a PDF Bab/Hal/Baris location.

    Returns ``(attributions, support)`` where ``support`` summarises the answer:
    ``gold`` (best evidence lies in a gold section), ``other_section`` (supported, but
    by a non-gold section) or ``none`` (no lexical support found in the fed passages).
    """
    claims = split_into_claims(answer_text)[:max_claims]
    if not claims:
        return [], "n/a"
    valid = [c for c in cited_ids if 1 <= c <= len(fed_chunks)]
    candidates = valid or list(range(1, len(fed_chunks) + 1))
    gold = {str(s) for s in gold_sections}
    rows: list[dict[str, Any]] = []
    for claim in claims:
        best: tuple[float, int, str] | None = None
        for pid in candidates:
            chunk = fed_chunks[pid - 1]
            hits = best_evidence_sentences(claim, str(chunk.get("text", "")), key_facts=key_facts)
            if hits and (best is None or hits[0][1] > best[0]):
                best = (hits[0][1], pid, hits[0][0])
        if best is None or best[0] < 2:
            rows.append({"claim": claim, "passage": None, "supported": False})
            continue
        score, pid, sentence = best
        chunk = fed_chunks[pid - 1]
        loc = None
        for sid in chunk.get("section_ids") or []:
            loc = locate_span(str(sid), sentence, sections)
            if loc is not None:
                break
        rows.append(
            {
                "claim": claim,
                "passage": pid,
                "cited": pid in valid,
                "chunk_id": chunk.get("chunk_id"),
                "evidence_en": sentence,
                "lexical_score": score,
                "supported": True,
                "in_gold_section": bool({str(s) for s in chunk.get("section_ids") or []} & gold),
                "location": loc.to_dict() if loc else None,
            }
        )
    supported = [r for r in rows if r.get("supported")]
    if not supported:
        support = "none"
    elif any(r.get("in_gold_section") for r in supported):
        support = "gold"
    else:
        support = "other_section"
    return rows, support


def class_distribution(items: Sequence[ClassifiedAnswer]) -> dict[str, Any]:
    counts = Counter(i.answer_class for i in items)
    n = len(items) or 1
    return {
        "n": len(items),
        "counts": {c: counts.get(c, 0) for c in CLASS_ORDER},
        "shares": {c: round(counts.get(c, 0) / n, 4) for c in CLASS_ORDER},
    }


def efficiency_summary(items: Sequence[ClassifiedAnswer]) -> dict[str, Any]:
    """Answer length & 'efficient-correct' share (correct AND <= 2x gold length, max 80 words)."""
    answered = [i for i in items if not i.abstained and i.answer_class != "service_error"]
    correct = [i for i in answered if i.strict_correct]

    def median(vals: list[float]) -> float | None:
        if not vals:
            return None
        s = sorted(vals)
        m = len(s) // 2
        return float(s[m]) if len(s) % 2 else (s[m - 1] + s[m]) / 2

    def is_efficient(i: ClassifiedAnswer) -> bool:
        return i.strict_correct and i.answer_words <= min(80, max(25, 2 * i.gold_words))

    ratio = [i.answer_words / max(1, i.gold_words) for i in answered]
    density = [
        i.matched_facts / max(1, i.answer_words) * 100 for i in answered if i.total_facts > 0
    ]
    return {
        "n_answered": len(answered),
        "median_words": median([i.answer_words for i in answered]),
        "median_words_correct": median([i.answer_words for i in correct]),
        "median_verbosity_ratio": round(median(ratio), 3) if ratio else None,
        "keyfacts_per_100_words": round(sum(density) / len(density), 3) if density else None,
        "efficient_correct_rate": round(
            sum(is_efficient(i) for i in items) / max(1, len(items)), 4
        ),
        "mean_tokens_out": round(sum(i.tokens_out for i in items) / max(1, len(items)), 2),
    }
