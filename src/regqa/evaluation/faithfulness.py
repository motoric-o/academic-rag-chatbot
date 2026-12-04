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

import re
from dataclasses import dataclass, field

# ---------------------------------------------------------------------------
#  Lazy-loaded NLI model (heavy import, so only load when first needed)
# ---------------------------------------------------------------------------

_nli_pipeline = None


def _get_nli_pipeline():
    """Load the NLI pipeline lazily on first call (CPU only)."""
    global _nli_pipeline
    if _nli_pipeline is None:
        try:
            from transformers import pipeline  # type: ignore

            _nli_pipeline = pipeline(
                "text-classification",
                model="cross-encoder/nli-deberta-v3-base",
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

    # Split on sentence-ending punctuation
    sentences = re.split(r"(?<=[.!?])\s+", text)
    # Filter out very short fragments (< 5 chars) and strip
    return [s.strip() for s in sentences if len(s.strip()) >= 5]


# ---------------------------------------------------------------------------
#  Core NLI scoring
# ---------------------------------------------------------------------------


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

    # --- Run NLI model ---
    nli = _get_nli_pipeline()
    claim_results: list[ClaimResult] = []

    for claim in claims:
        best_entailment_score = 0.0
        best_label = "NEUTRAL"
        best_passage_idx = -1

        for pidx, passage in enumerate(context_passages):
            # NLI input pair: premise=passage, hypothesis=claim
            preds = nli({"text": passage, "text_pair": claim})
            if isinstance(preds, dict):
                preds = [preds]
            if isinstance(preds, list) and len(preds) > 0:
                pred = preds[0]
                label = str(pred.get("label", "NEUTRAL")).strip().upper()
                score = float(pred.get("score", 0.0))

                if label in ("ENTAILMENT", "ENTAILED") and score > best_entailment_score:
                    best_entailment_score = score
                    best_label = label
                    best_passage_idx = pidx

        supported = best_entailment_score >= threshold
        claim_results.append(
            ClaimResult(
                claim=claim,
                best_label=best_label,
                best_score=best_entailment_score,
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
        "mean_faithfulness": total_faithfulness / n,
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
