"""NLI entailment faithfulness & hallucination checker.

Owner: Member D (spec §11.2).

Approach (sentence-level NLI):
1. Split the model's answer into individual claims / sentences.
2. For each claim, run an NLI cross-encoder against every provided context
   passage and take the best entailment score.
3. A claim is "supported" if its best entailment score >= threshold.
4. Faithfulness  = fraction of claims that are supported.
5. Hallucination = 1 if any claim is unsupported, else 0 (per-answer flag).

The NLI model (e.g. DeBERTa-v3 MNLI/ANLI) runs on CPU — no GPU required.
"""

from __future__ import annotations

import os
import re
from dataclasses import dataclass, field

# ---------------------------------------------------------------------------
#  Lazy-loaded NLI model (heavy import, so only load when first needed)
# ---------------------------------------------------------------------------

_nli_pipeline = None
NLI_MODEL_ID = os.getenv("REGQA_NLI_MODEL", "cross-encoder/nli-deberta-v3-base")
# Name recorded in outputs (e.g. the hub id when REGQA_NLI_MODEL points at a local snapshot).
NLI_MODEL_LABEL = os.getenv("REGQA_NLI_MODEL_LABEL", NLI_MODEL_ID)
# Premise granularity. "window" (default): each claim is checked against short windows
# of 1-3 consecutive passage sentences (top WINDOW_TOP_K by lexical overlap over all fed
# passages) and the max entailment is kept (SummaC-style). Cross-encoders trained on
# MNLI/SNLI premises of 1-2 sentences under-detect entailment against 250-token passages
# (verbatim sentences scored ~0.01). "passage": the original whole-passage premise.
PREMISE_MODE = os.getenv("REGQA_NLI_PREMISE", "window")
WINDOW_MAX_SENTS = 3
WINDOW_TOP_K = 6
MIN_CLAIM_WORDS = 3
# (premise, hypothesis) -> entailment probability; shared across a batch so identical
# answers (deterministic local repeats) are scored once.
_ENTAILMENT_CACHE: dict[tuple[str, str], float] = {}


def _get_nli_pipeline():
    """Load the NLI pipeline lazily on first call (CPU only)."""
    global _nli_pipeline
    if _nli_pipeline is None:
        try:
            from transformers import pipeline  # type: ignore

            _nli_pipeline = pipeline(
                "text-classification",
                model=NLI_MODEL_ID,
                device=-1,  # CPU
            )
        except ImportError as exc:
            raise RuntimeError(
                "transformers is required for the NLI faithfulness checker. "
                "Install with: pip install transformers torch"
            ) from exc
    return _nli_pipeline


# ---------------------------------------------------------------------------
#  Data structures
# ---------------------------------------------------------------------------


@dataclass
class ClaimResult:
    """NLI result for a single claim."""

    claim: str
    best_label: str  # "ENTAILMENT", "NEUTRAL", "CONTRADICTION"
    best_score: float  # probability of the best_label
    supported: bool  # best entailment score >= threshold
    best_passage_idx: int = -1  # which context passage matched best


@dataclass
class FaithfulnessResult:
    """Aggregated faithfulness result for one model answer."""

    answer: str
    claims: list[ClaimResult] = field(default_factory=list)
    faithfulness_score: float = 0.0  # fraction of supported claims
    hallucination_flag: bool = False  # True if any claim is unsupported
    num_claims: int = 0
    num_supported: int = 0


# ---------------------------------------------------------------------------
#  Sentence splitting
# ---------------------------------------------------------------------------


def split_into_claims(text: str) -> list[str]:
    """Split answer text into atomic claim sentences.

    Uses a simple sentence-boundary regex. For production use, consider
    a proper sentence tokenizer (e.g. spaCy or NLTK).
    """
    # Remove the "Sources: [n], [m]" trailer if present
    text = re.sub(r"\s*Sources:\s*\[.*$", "", text, flags=re.IGNORECASE)
    text = text.strip()
    if not text or text == "NOT_FOUND":
        return []

    # Split on sentence-ending punctuation and on line breaks (bullets / numbered lists)
    pieces = re.split(r"(?<=[.!?])\s+|\n+", text)
    claims: list[str] = []
    for piece in pieces:
        c = _clean_claim(piece)
        # Headers and list fragments ("Background of the problem", "2.") are not
        # verifiable statements; keep claims with at least MIN_CLAIM_WORDS words.
        # Section headers ending in ":" introduce a list rather than assert something.
        if c.endswith(":"):
            continue
        if len(re.findall(r"[A-Za-z0-9]+", c)) >= MIN_CLAIM_WORDS:
            claims.append(c)
    return claims


def _clean_claim(text: str) -> str:
    """Strip markdown emphasis, bullets and list numbering from a claim."""
    t = text.replace("**", "").replace("__", "")
    t = re.sub(r"^\s*(?:[*\-\u2022\u2013]+|\(?\d{1,2}[.)])\s+", "", t)
    t = re.sub(r"\[(?:\d+\s*,?\s*)+\]", "", t)  # inline citation markers [1], [2, 3]
    return re.sub(r"\s+", " ", t).strip()


_WORD_RE = re.compile(r"[a-z0-9]+")
_STOP = frozenset(
    "the a an of to and or in on for is are be by with as at from that this it its "
    "must may can will which who their there these those not no if than then also "
    "students student".split()
)


def _content_tokens(text: str) -> set[str]:
    return {w for w in _WORD_RE.findall(text.lower()) if w not in _STOP}


def passage_windows(passage: str, max_sents: int = WINDOW_MAX_SENTS) -> list[str]:
    """All windows of 1..max_sents consecutive sentences of a passage."""
    sents = [s.strip() for s in re.split(r"(?<=[.!?;:])\s+|\n+", passage) if len(s.strip()) >= 3]
    wins: list[str] = []
    for i in range(len(sents)):
        for n in range(1, max_sents + 1):
            if i + n <= len(sents):
                wins.append(" ".join(sents[i : i + n]))
    return list(dict.fromkeys(wins)) or [passage]


def candidate_premises(
    claim: str, passages: list[str], top_k: int = WINDOW_TOP_K
) -> list[tuple[int, str]]:
    """(passage_idx, window) pairs most likely to entail ``claim`` (lexical recall)."""
    ct = _content_tokens(claim)
    nums = {w for w in ct if any(ch.isdigit() for ch in w)}
    scored: list[tuple[float, int, int, str]] = []
    for pidx, passage in enumerate(passages):
        for widx, win in enumerate(passage_windows(passage)):
            wt = _content_tokens(win)
            hit = len(ct & wt) + 2 * len(nums & wt)
            denom = len(ct) + 2 * len(nums) or 1
            # Prefer shorter windows at equal recall (less distracting premise).
            scored.append((hit / denom - 0.001 * len(wt), pidx, widx, win))
    scored.sort(key=lambda x: (-x[0], x[1], x[2]))
    return [(pidx, win) for _, pidx, _, win in scored[:top_k]]


# ---------------------------------------------------------------------------
#  Core NLI scoring
# ---------------------------------------------------------------------------


def _entailment_from_output(out) -> float:
    """Extract P(entailment) from a pipeline output (all-label list or top-1 dict)."""
    if isinstance(out, dict):
        out = [out]
    if not isinstance(out, list):
        return 0.0
    if out and isinstance(out[0], list):  # nested [[...]] for a single input
        out = out[0]
    for pred in out:
        label = str(pred.get("label", "")).strip().upper()
        if label in ("ENTAILMENT", "ENTAILED", "LABEL_1"):
            return float(pred.get("score", 0.0))
    return 0.0


def _score_pairs(nli, pairs: list[tuple[str, str]], batch_size: int = 16) -> None:
    """Fill ``_ENTAILMENT_CACHE`` for (premise, hypothesis) pairs not scored yet."""
    todo = list(dict.fromkeys(p for p in pairs if p not in _ENTAILMENT_CACHE))
    if not todo:
        return
    payloads = [{"text": prem, "text_pair": hyp} for prem, hyp in todo]
    try:
        outputs = nli(payloads, top_k=None, truncation=True, batch_size=batch_size)
        if not isinstance(outputs, list) or len(outputs) != len(payloads):
            raise TypeError("unexpected batched output")
    except TypeError:
        # Simple callables (tests, older pipelines) take one dict at a time.
        outputs = [nli(pl) for pl in payloads]
    for key, out in zip(todo, outputs, strict=True):
        _ENTAILMENT_CACHE[key] = _entailment_from_output(out)


def check_faithfulness(
    answer: str,
    context_passages: list[str],
    threshold: float = 0.5,
    use_model: bool = True,
) -> FaithfulnessResult:
    """Check whether an answer is faithful to the provided context passages.

    Parameters
    ----------
    answer : str
        The model's generated answer text.
    context_passages : list[str]
        The context passages that were fed to the model.
    threshold : float
        Minimum entailment probability to consider a claim supported.
    use_model : bool
        If False, skip NLI model and return a placeholder (for testing).

    Returns
    -------
    FaithfulnessResult
        Aggregated faithfulness metrics and per-claim breakdown.
    """
    claims = split_into_claims(answer)
    result = FaithfulnessResult(answer=answer, num_claims=len(claims))

    if not claims:
        result.faithfulness_score = 1.0  # trivially faithful (no claims)
        return result

    if not context_passages:
        # No context → every claim is unsupported
        result.claims = [
            ClaimResult(
                claim=c,
                best_label="NEUTRAL",
                best_score=0.0,
                supported=False,
            )
            for c in claims
        ]
        result.hallucination_flag = True
        return result

    if not use_model:
        # Placeholder mode: mark all claims as "unknown"
        result.claims = [
            ClaimResult(
                claim=c,
                best_label="NEUTRAL",
                best_score=0.0,
                supported=False,
            )
            for c in claims
        ]
        return result

    # --- Run NLI model (batched, cached) ---
    nli = _get_nli_pipeline()
    if PREMISE_MODE == "window":
        premises = {c: candidate_premises(c, context_passages) for c in claims}
    else:
        premises = {c: list(enumerate(context_passages)) for c in claims}
    pairs = [(p, c) for c in claims for _, p in premises[c]]
    _score_pairs(nli, pairs)
    claim_results: list[ClaimResult] = []

    for claim in claims:
        best_entailment_score = 0.0
        best_label = "NEUTRAL"
        best_passage_idx = -1
        for pidx, premise in premises[claim]:
            score = _ENTAILMENT_CACHE.get((premise, claim), 0.0)
            if score > best_entailment_score:
                best_entailment_score = score
                best_label = "ENTAILMENT" if score >= threshold else "NEUTRAL"
                best_passage_idx = pidx

        supported = best_entailment_score >= threshold
        claim_results.append(
            ClaimResult(
                claim=claim,
                best_label=best_label,
                best_score=round(best_entailment_score, 4),
                supported=supported,
                best_passage_idx=best_passage_idx,
            )
        )

    result.claims = claim_results
    result.num_supported = sum(1 for c in claim_results if c.supported)
    result.faithfulness_score = (
        result.num_supported / result.num_claims if result.num_claims > 0 else 1.0
    )
    result.hallucination_flag = result.num_supported < result.num_claims

    return result


# ---------------------------------------------------------------------------
#  Batch evaluation helper
# ---------------------------------------------------------------------------


def extract_answer_and_passages(
    prediction: dict,
    contexts_by_qid: dict[str, dict] | None = None,
    top_k_context: int = 4,
) -> tuple[str, list[str]]:
    """Extract answer text and fed context passages from a raw or simplified prediction."""
    if prediction.get("error") is not None:
        return "", []

    parsed = prediction.get("parsed")
    if isinstance(parsed, dict):
        if parsed.get("abstained"):
            answer = "NOT_FOUND"
        else:
            answer = str(parsed.get("answer_text", ""))
    else:
        answer = str(prediction.get("answer", prediction.get("answer_text", "")))

    passages = prediction.get("context_passages")
    if passages is None and contexts_by_qid is not None:
        qid = str(prediction.get("qid", ""))
        ctx = contexts_by_qid.get(qid)
        if ctx is None and qid.startswith("dev_b_"):
            ctx = contexts_by_qid.get("draft_b_" + qid.removeprefix("dev_b_"))
        if ctx is not None:
            chunks = list(ctx.get("chunks") or [])[:top_k_context]
            passages = [str(c.get("text", "")) for c in chunks if c.get("text")]

    return answer, list(passages or [])


def evaluate_faithfulness_batch(
    predictions: list[dict],
    threshold: float = 0.5,
    use_model: bool = True,
    contexts_by_qid: dict[str, dict] | None = None,
    top_k_context: int = 4,
) -> dict:
    """Evaluate faithfulness across a batch of predictions.

    Supports both pre-expanded dicts (keys: ``answer``, ``context_passages``)
    and contract §13 ``predictions.jsonl`` rows paired with ``contexts_by_qid``.
    """
    results: list[dict] = []
    total_faithfulness = 0.0
    total_hallucinated = 0

    for pred in predictions:
        answer, passages = extract_answer_and_passages(
            pred, contexts_by_qid=contexts_by_qid, top_k_context=top_k_context
        )
        qid = pred.get("qid", "unknown")

        fr = check_faithfulness(answer, passages, threshold, use_model)

        results.append(
            {
                "qid": qid,
                "model": pred.get("model", ""),
                "precision": pred.get("precision", ""),
                "faithfulness_score": fr.faithfulness_score,
                "hallucination_flag": fr.hallucination_flag,
                "num_claims": fr.num_claims,
                "num_supported": fr.num_supported,
                "claims": [
                    {
                        "claim": c.claim,
                        "supported": c.supported,
                        "best_label": c.best_label,
                        "best_score": c.best_score,
                        "best_passage_idx": c.best_passage_idx,
                    }
                    for c in fr.claims
                ],
            }
        )
        total_faithfulness += fr.faithfulness_score
        if fr.hallucination_flag:
            total_hallucinated += 1

    n = len(predictions) if predictions else 1
    return {
        "nli_model": NLI_MODEL_LABEL if use_model else None,
        "premise_mode": PREMISE_MODE,
        "window_top_k": WINDOW_TOP_K if PREMISE_MODE == "window" else None,
        "model_loaded": bool(use_model),
        "threshold": threshold,
        "mean_faithfulness": total_faithfulness / n,
        "mean_faithfulness_answered": (
            sum(r["faithfulness_score"] for r in results if r["num_claims"] > 0)
            / max(1, sum(1 for r in results if r["num_claims"] > 0))
        ),
        "n_answered": sum(1 for r in results if r["num_claims"] > 0),
        "hallucination_rate": total_hallucinated / n,
        "num_predictions": len(predictions),
        "per_prediction": results,
    }


def validate_nli_against_human(
    nli_batch_result: dict,
    human_labels: list[dict],
) -> dict:
    """Validate NLI faithfulness predictions against a blind human-labeled subset (§11.2).

    Each item in ``human_labels`` needs ``qid`` (plus optional ``model``, ``precision``)
    and ``faithful`` (bool). Positive class = faithful (no hallucination).
    """
    nli_rows = nli_batch_result.get("per_prediction", [])
    by_composite: dict[tuple[str, str, str], bool] = {}
    by_qid: dict[str, bool] = {}
    for row in nli_rows:
        is_faithful = not bool(row.get("hallucination_flag", False))
        qid = str(row.get("qid", ""))
        by_composite[(qid, str(row.get("model", "")), str(row.get("precision", "")))] = is_faithful
        by_qid.setdefault(qid, is_faithful)

    tp = fp = fn = tn = 0
    for item in human_labels:
        qid = str(item.get("qid", ""))
        key = (qid, str(item.get("model", "")), str(item.get("precision", "")))
        pred_faithful = by_composite.get(key, by_qid.get(qid))
        if pred_faithful is None:
            continue
        gold_faithful = bool(item["faithful"])
        if pred_faithful and gold_faithful:
            tp += 1
        elif pred_faithful and not gold_faithful:
            fp += 1
        elif not pred_faithful and gold_faithful:
            fn += 1
        else:
            tn += 1

    compared = tp + fp + fn + tn
    accuracy = (tp + tn) / compared if compared else 0.0
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) else 0.0
    return {
        "n_compared": compared,
        "tp": tp,
        "fp": fp,
        "fn": fn,
        "tn": tn,
        "accuracy": round(accuracy, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
    }
