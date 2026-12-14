"""Secondary LLM judge and human-agreement helpers.

Owner: Member D (spec §11.1).

The LLM judge uses a model that is NOT under test (e.g. Gemini Flash via
AI Studio free tier) to rate answers on a 0-1-2 scale.  Its scores are
compared against human ratings to compute inter-rater agreement (Cohen's
kappa).  The judge is *secondary* — human ratings are the gold standard.

This module also contains helpers for the human rating sheet and
inter-rater agreement computation.
"""

from __future__ import annotations

import csv
import json
import math
import os
import random
import time
from collections import Counter, defaultdict
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

# ---------------------------------------------------------------------------
#  Data structures
# ---------------------------------------------------------------------------


@dataclass
class JudgeRating:
    """A single rating from the LLM judge."""

    qid: str
    model: str
    precision: str
    answer: str
    gold_answer: str
    rating: int  # 0, 1, or 2
    rationale: str = ""


@dataclass
class HumanRating:
    """A single human rating entry."""

    qid: str
    model: str
    precision: str
    rating: int  # 0, 1, or 2
    rater: str = ""
    notes: str = ""


# ---------------------------------------------------------------------------
#  LLM Judge prompt
# ---------------------------------------------------------------------------

JUDGE_SYSTEM_PROMPT = """\
You are a strict academic regulation QA evaluator. You will be given:
1. A QUESTION about academic regulations
2. The GOLD (correct) ANSWER
3. The MODEL'S ANSWER to evaluate

Rate the model's answer on this scale:
  0 = Incorrect or irrelevant — wrong information, contradicts gold, or misses the point
  1 = Partially correct — captures some facts but is incomplete or slightly inaccurate
  2 = Fully correct — captures all key facts from the gold answer accurately

Respond ONLY with valid JSON:
{"rating": <0|1|2>, "rationale": "<brief explanation>"}
"""

JUDGE_USER_TEMPLATE = """\
QUESTION: {question}

GOLD ANSWER: {gold_answer}

MODEL'S ANSWER: {model_answer}

Your JSON rating:"""


def build_judge_prompt(
    question: str, gold_answer: str, model_answer: str
) -> list[dict[str, str]]:
    """Build the chat-format messages for the LLM judge.

    Returns the messages list suitable for a chat-completion API call.
    """
    return [
        {"role": "system", "content": JUDGE_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": JUDGE_USER_TEMPLATE.format(
                question=question,
                gold_answer=gold_answer,
                model_answer=model_answer,
            ),
        },
    ]


def parse_judge_response(raw: str) -> dict[str, Any]:
    """Parse the JSON response from the judge model.

    Returns {"rating": int, "rationale": str} or raises ValueError.
    """
    # Try to extract JSON from the response
    raw = raw.strip()
    # Handle markdown code blocks
    if raw.startswith("```"):
        lines = raw.split("\n")
        raw = "\n".join(lines[1:-1] if lines[-1].strip() == "```" else lines[1:])

    try:
        data = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError(f"Judge response is not valid JSON: {e}\nRaw: {raw}") from e

    rating = data.get("rating")
    if rating not in (0, 1, 2):
        raise ValueError(
            f"Judge rating must be 0, 1, or 2, got: {rating}\nRaw: {raw}"
        )

    return {
        "rating": int(rating),
        "rationale": str(data.get("rationale", "")),
    }


# ---------------------------------------------------------------------------
#  Cohen's Kappa
# ---------------------------------------------------------------------------


def cohens_kappa(ratings_a: list[int], ratings_b: list[int]) -> float:
    """Compute Cohen's kappa for two lists of ordinal ratings (0, 1, 2).

    Parameters
    ----------
    ratings_a, ratings_b : list[int]
        Paired ratings from two raters. Must be the same length.

    Returns
    -------
    float
        Cohen's kappa coefficient. 1.0 = perfect agreement, 0 = chance.

    Raises
    ------
    ValueError
        If the inputs have different lengths or are empty.
    """
    if len(ratings_a) != len(ratings_b):
        raise ValueError(
            f"Rating lists must have the same length: {len(ratings_a)} != {len(ratings_b)}"
        )
    if not ratings_a:
        raise ValueError("Rating lists must not be empty")

    n = len(ratings_a)
    categories = sorted(set(ratings_a) | set(ratings_b))

    # Build confusion matrix
    matrix: dict[tuple[int, int], int] = {}
    for cat_a in categories:
        for cat_b in categories:
            matrix[(cat_a, cat_b)] = 0
    for a, b in zip(ratings_a, ratings_b, strict=True):
        matrix[(a, b)] += 1

    # Observed agreement
    p_o = sum(matrix[(c, c)] for c in categories) / n

    # Expected agreement by chance
    p_e = 0.0
    for c in categories:
        row_sum = sum(matrix[(c, cb)] for cb in categories)
        col_sum = sum(matrix[(ca, c)] for ca in categories)
        p_e += (row_sum / n) * (col_sum / n)

    if p_e == 1.0:
        return 1.0  # Perfect agreement (avoid division by zero)

    return (p_o - p_e) / (1.0 - p_e)


# ---------------------------------------------------------------------------
#  Human rating sheet I/O
# ---------------------------------------------------------------------------


def create_rating_sheet_template(
    output_path: str | Path,
    predictions: list[dict],
) -> Path:
    """Create a CSV template for human rating.

    Parameters
    ----------
    output_path : str | Path
        Path to write the CSV template.
    predictions : list[dict]
        Each dict should have: qid, model, precision, answer_text (or answer).

    Returns
    -------
    Path
        The path to the created CSV file.
    """
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    fieldnames = ["qid", "model", "precision", "answer", "rating", "rater", "notes"]

    with open(output_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for pred in predictions:
            writer.writerow(
                {
                    "qid": pred.get("qid", ""),
                    "model": pred.get("model", ""),
                    "precision": pred.get("precision", ""),
                    "answer": pred.get("answer_text", pred.get("answer", "")),
                    "rating": "",  # To be filled by human rater
                    "rater": "",
                    "notes": "",
                }
            )

    return output_path


def load_human_ratings(csv_path: str | Path) -> list[HumanRating]:
    """Load completed human ratings from a CSV file.

    Returns only rows where rating is non-empty.
    """
    ratings: list[HumanRating] = []
    with open(csv_path, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rating_str = row.get("rating", "").strip()
            if rating_str and rating_str in ("0", "1", "2"):
                ratings.append(
                    HumanRating(
                        qid=row.get("qid", ""),
                        model=row.get("model", ""),
                        precision=row.get("precision", ""),
                        rating=int(rating_str),
                        rater=row.get("rater", ""),
                        notes=row.get("notes", ""),
                    )
                )
    return ratings


def compute_agreement(
    ratings_file_a: str | Path,
    ratings_file_b: str | Path,
) -> dict[str, Any]:
    """Compute inter-rater agreement between two rating files.

    Matches ratings by (qid, model, precision) keys and computes Cohen's kappa.

    Returns
    -------
    dict
        {"kappa": float, "n_overlap": int, "agreement_pct": float}
    """
    ratings_a = {
        (r.qid, r.model, r.precision): r.rating
        for r in load_human_ratings(ratings_file_a)
    }
    ratings_b = {
        (r.qid, r.model, r.precision): r.rating
        for r in load_human_ratings(ratings_file_b)
    }

    overlap_keys = sorted(set(ratings_a.keys()) & set(ratings_b.keys()))
    if not overlap_keys:
        return {"kappa": 0.0, "n_overlap": 0, "agreement_pct": 0.0}

    list_a = [ratings_a[k] for k in overlap_keys]
    list_b = [ratings_b[k] for k in overlap_keys]

    exact_match = sum(1 for a, b in zip(list_a, list_b, strict=True) if a == b)

    return {
        "kappa": cohens_kappa(list_a, list_b),
        "n_overlap": len(overlap_keys),
        "agreement_pct": exact_match / len(overlap_keys) * 100,
    }


# ---------------------------------------------------------------------------
#  Secondary LLM judge runner (spec §0.5, §11.1, M7)
# ---------------------------------------------------------------------------


def extract_prediction_answer(prediction: dict[str, Any]) -> str:
    """Extract generated answer text from a §13 predictions row or simplified dict."""
    if prediction.get("error") is not None:
        return f"[ERROR: {prediction.get('error')}]"
    parsed = prediction.get("parsed")
    if isinstance(parsed, dict):
        if parsed.get("abstained"):
            return "NOT_FOUND"
        return str(parsed.get("answer_text", ""))
    return str(prediction.get("answer_text", prediction.get("answer", "")))


def call_gemini_judge(
    messages: list[dict[str, str]],
    *,
    model: str = "gemini-2.5-flash",
    api_key: str | None = None,
    timeout_s: float = 30.0,
    max_output_tokens: int = 256,
) -> str:
    """Call Google Gemini generateContent REST API for secondary LLM judging."""
    import httpx

    key = api_key or os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        raise RuntimeError(
            "GEMINI_API_KEY is missing. Add it to .env before running live LLM judge."
        )

    system_text = "\n\n".join(m["content"] for m in messages if m["role"] == "system")
    user_text = "\n\n".join(m["content"] for m in messages if m["role"] != "system")
    payload: dict[str, Any] = {
        "contents": [{"role": "user", "parts": [{"text": user_text}]}],
        "generationConfig": {"temperature": 0.0, "maxOutputTokens": max_output_tokens},
    }
    if "2.5-flash" in model:
        # Judging needs no reasoning tokens; they would eat the output budget.
        payload["generationConfig"]["thinkingConfig"] = {"thinkingBudget": 0}
    if system_text:
        payload["systemInstruction"] = {"parts": [{"text": system_text}]}

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={key}"
    )
    with httpx.Client(timeout=timeout_s) as client:
        resp = client.post(url, json=payload)
        resp.raise_for_status()
        data = resp.json()

    candidates = data.get("candidates") or []
    if not candidates:
        raise ValueError(f"Gemini judge returned no candidates: {data}")
    parts = ((candidates[0].get("content") or {}).get("parts")) or []
    text = "".join(str(p.get("text", "")) for p in parts).strip()
    if not text:
        raise ValueError("Gemini judge returned empty text")
    return text


def run_llm_judge_batch(
    predictions: Sequence[dict[str, Any]],
    eval_set: dict[str, dict[str, Any]],
    *,
    judge_fn: Callable[[list[dict[str, str]]], str] | None = None,
    model: str = "gemini-2.5-flash",
    api_key: str | None = None,
    delay_s: float = 0.0,
) -> dict[str, Any]:
    """Rate a batch of predictions using an LLM judge (custom fn or Gemini API)."""
    caller = judge_fn or (lambda msgs: call_gemini_judge(msgs, model=model, api_key=api_key))

    ratings: list[JudgeRating] = []
    errors: list[dict[str, Any]] = []
    counts: Counter[int] = Counter()

    for idx, pred in enumerate(predictions):
        qid = str(pred.get("qid", ""))
        eval_item = eval_set.get(qid, {})
        question = str(eval_item.get("question", pred.get("question", "")))
        gold_answer = str(eval_item.get("gold_answer", pred.get("gold_answer", "")))
        model_answer = extract_prediction_answer(pred)

        messages = build_judge_prompt(question, gold_answer, model_answer)
        try:
            raw = caller(messages)
            parsed = parse_judge_response(raw)
            jr = JudgeRating(
                qid=qid,
                model=str(pred.get("model", "")),
                precision=str(pred.get("precision", "")),
                answer=model_answer,
                gold_answer=gold_answer,
                rating=parsed["rating"],
                rationale=parsed["rationale"],
            )
            ratings.append(jr)
            counts[jr.rating] += 1
        except Exception as exc:  # noqa: BLE001 - log error row & continue batch
            errors.append(
                {
                    "qid": qid,
                    "model": pred.get("model", ""),
                    "precision": pred.get("precision", ""),
                    "error": str(exc),
                }
            )
        if delay_s > 0 and idx + 1 < len(predictions):
            time.sleep(delay_s)

    n_ok = len(ratings)
    mean_rating = sum(r.rating for r in ratings) / n_ok if n_ok else 0.0
    return {
        "judge_model": model,
        "n_total": len(predictions),
        "n_rated": n_ok,
        "n_errors": len(errors),
        "mean_rating": round(mean_rating, 4),
        "distribution": {str(k): counts[k] for k in (0, 1, 2)},
        "ratings": [asdict(r) for r in ratings],
        "errors": errors,
    }


def evaluate_judge_vs_human(
    judge_ratings: Sequence[JudgeRating | dict[str, Any]],
    human_ratings: Sequence[HumanRating],
) -> dict[str, Any]:
    """Compute Cohen's kappa and exact agreement between LLM judge and humans."""
    judge_map: dict[tuple[str, str, str], int] = {}
    for jr in judge_ratings:
        if isinstance(jr, JudgeRating):
            key = (jr.qid, jr.model, jr.precision)
            judge_map[key] = jr.rating
        else:
            key = (str(jr.get("qid", "")), str(jr.get("model", "")), str(jr.get("precision", "")))
            judge_map[key] = int(jr["rating"])

    human_map = {(hr.qid, hr.model, hr.precision): hr.rating for hr in human_ratings}
    overlap = sorted(set(judge_map) & set(human_map))
    if not overlap:
        return {"kappa": 0.0, "n_overlap": 0, "agreement_pct": 0.0}

    j_scores = [judge_map[k] for k in overlap]
    h_scores = [human_map[k] for k in overlap]
    exact = sum(1 for a, b in zip(j_scores, h_scores, strict=True) if a == b)
    return {
        "kappa": round(cohens_kappa(j_scores, h_scores), 4),
        "n_overlap": len(overlap),
        "agreement_pct": round(exact / len(overlap) * 100, 2),
    }


# ---------------------------------------------------------------------------
#  Stratified team rating sheet generator with 20% overlap (spec §0.5, §11.1)
# ---------------------------------------------------------------------------


def _stratified_sample(
    items: list[dict[str, Any]],
    eval_set: dict[str, dict[str, Any]],
    limit: int,
    rng: random.Random,
) -> list[dict[str, Any]]:
    """Sample up to ``limit`` unique-qid items stratified across question type."""
    seen: dict[str, dict[str, Any]] = {}
    for item in items:
        qid = str(item.get("qid", ""))
        if qid and qid not in seen:
            seen[qid] = item

    unique_items = list(seen.values())
    if len(unique_items) <= limit:
        rng.shuffle(unique_items)
        return unique_items

    buckets: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for item in unique_items:
        qtype = str(eval_set.get(str(item.get("qid", "")), {}).get("type", "unknown"))
        buckets[qtype].append(item)

    for bucket in buckets.values():
        rng.shuffle(bucket)

    selected: list[dict[str, Any]] = []
    bucket_keys = sorted(buckets)
    while len(selected) < limit:
        progressed = False
        for key in bucket_keys:
            if buckets[key] and len(selected) < limit:
                selected.append(buckets[key].pop())
                progressed = True
        if not progressed:
            break
    return selected


def build_stratified_rating_sheets(
    predictions: Sequence[dict[str, Any]],
    eval_set: dict[str, dict[str, Any]],
    output_dir: str | Path,
    *,
    raters: Sequence[str] = ("A", "B", "C", "D"),
    per_system: int = 60,
    overlap_ratio: float = 0.20,
    seed: int = 42,
) -> dict[str, Any]:
    """Split a stratified human-rating sample across raters with deterministic overlap.

    Writes ``ratings_<rater>.csv`` files (backwards-compatible with ``load_human_ratings``
    and ``compute_agreement``) plus ``assignment_manifest.json`` under ``output_dir``.
    """
    if len(raters) < 2:
        raise ValueError("At least two raters are required to assign overlap")
    if not (0.0 <= overlap_ratio <= 1.0):
        raise ValueError("overlap_ratio must be between 0.0 and 1.0")

    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    rng = random.Random(seed)

    by_system: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for pred in predictions:
        by_system[(str(pred.get("model", "")), str(pred.get("precision", "")))].append(pred)

    sampled: list[dict[str, Any]] = []
    per_system_sampled: dict[str, int] = {}
    for sys_key in sorted(by_system):
        chosen = _stratified_sample(by_system[sys_key], eval_set, per_system, rng)
        sampled.extend(chosen)
        per_system_sampled[f"{sys_key[0]} ({sys_key[1]})"] = len(chosen)

    rng.shuffle(sampled)
    n_total = len(sampled)
    n_overlap = math.ceil(n_total * overlap_ratio) if n_total and overlap_ratio > 0 else 0

    per_rater_rows: dict[str, list[dict[str, Any]]] = {r: [] for r in raters}
    overlap_pairs: list[dict[str, str]] = []

    def _row_dict(pred: dict[str, Any], *, is_overlap: bool, partner: str) -> dict[str, Any]:
        qid = str(pred.get("qid", ""))
        eval_item = eval_set.get(qid, {})
        return {
            "qid": qid,
            "model": str(pred.get("model", "")),
            "precision": str(pred.get("precision", "")),
            "type": str(eval_item.get("type", "")),
            "question": str(eval_item.get("question", "")),
            "gold_answer": str(eval_item.get("gold_answer", "")),
            "answer": extract_prediction_answer(pred),
            "rating": "",
            "rater": "",
            "is_overlap": "yes" if is_overlap else "no",
            "overlap_partner": partner,
            "notes": "",
        }

    for idx, pred in enumerate(sampled):
        if idx < n_overlap:
            primary = raters[idx % len(raters)]
            secondary = raters[(idx + 1) % len(raters)]
            per_rater_rows[primary].append(_row_dict(pred, is_overlap=True, partner=secondary))
            per_rater_rows[secondary].append(_row_dict(pred, is_overlap=True, partner=primary))
            overlap_pairs.append(
                {
                    "qid": str(pred.get("qid", "")),
                    "model": str(pred.get("model", "")),
                    "precision": str(pred.get("precision", "")),
                    "rater_1": primary,
                    "rater_2": secondary,
                }
            )
        else:
            owner = raters[idx % len(raters)]
            per_rater_rows[owner].append(_row_dict(pred, is_overlap=False, partner=""))

    fieldnames = [
        "qid",
        "model",
        "precision",
        "type",
        "question",
        "gold_answer",
        "answer",
        "rating",
        "rater",
        "is_overlap",
        "overlap_partner",
        "notes",
    ]
    written_files: dict[str, str] = {}
    for rater, rows in per_rater_rows.items():
        path = out_dir / f"ratings_{rater}.csv"
        with open(path, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(rows)
        written_files[rater] = str(path)

    manifest = {
        "n_unique_items": n_total,
        "n_overlap_items": n_overlap,
        "overlap_ratio_actual": round(n_overlap / n_total, 4) if n_total else 0.0,
        "per_rater_counts": {r: len(rows) for r, rows in per_rater_rows.items()},
        "per_system_sampled": per_system_sampled,
        "files": written_files,
        "overlap_pairs": overlap_pairs,
    }
    (out_dir / "assignment_manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return manifest


# ---------------------------------------------------------------------------
#  Week 4: batched, resumable judge over unique answers (spec §11.1 "batch several
#  answers per call"; keeps the Gemini free tier feasible for 4,620 predictions)
# ---------------------------------------------------------------------------

BATCH_JUDGE_SYSTEM_PROMPT = """\
You are a strict academic regulation QA evaluator. You will receive a JSON list of ITEMS.
Each item has: id, question, gold_answer, model_answer.

Rate EACH model_answer against its gold_answer:
  0 = Incorrect or irrelevant: wrong information, contradicts the gold answer, misses the point,
      or answers when the gold says the handbook does not contain the answer
  1 = Partially correct: some gold facts, but incomplete or slightly inaccurate
  2 = Fully correct: all gold facts, nothing contradicting the gold answer.
      "NOT_FOUND" is fully correct only when the gold answer says the information is not
      in the handbook.

Respond ONLY with a JSON array, one object per item, same order:
[{"id": "<id>", "rating": <0|1|2>, "rationale": "<max 20 words>"}]
"""


def build_batch_judge_messages(items: Sequence[dict[str, str]]) -> list[dict[str, str]]:
    payload = [
        {
            "id": it["id"],
            "question": it["question"],
            "gold_answer": it["gold_answer"],
            "model_answer": it["model_answer"],
        }
        for it in items
    ]
    return [
        {"role": "system", "content": BATCH_JUDGE_SYSTEM_PROMPT},
        {"role": "user", "content": "ITEMS:\n" + json.dumps(payload, ensure_ascii=False, indent=1)},
    ]


def parse_batch_judge_response(raw: str, expected_ids: Sequence[str]) -> dict[str, dict[str, Any]]:
    """Parse a JSON array of ratings; raises ValueError when ids/ratings are invalid."""
    text = raw.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text
        text = text.rsplit("```", 1)[0]
    start, end = text.find("["), text.rfind("]")
    if start < 0 or end < start:
        raise ValueError(f"Judge batch response has no JSON array: {raw[:200]}")
    data = json.loads(text[start : end + 1])
    out: dict[str, dict[str, Any]] = {}
    for row in data:
        rid = str(row.get("id", ""))
        rating = row.get("rating")
        if rid in expected_ids and rating in (0, 1, 2):
            out[rid] = {"rating": int(rating), "rationale": str(row.get("rationale", ""))}
    missing = [i for i in expected_ids if i not in out]
    if missing:
        raise ValueError(f"Judge batch response missing ids: {missing}")
    return out


def run_batched_judge(
    items: Sequence[dict[str, str]],
    *,
    cache_path: str | Path,
    judge_fn: Callable[[list[dict[str, str]]], str] | None = None,
    model: str = "gemini-2.5-flash-lite",
    batch_size: int = 8,
    delay_s: float = 4.0,
    max_calls: int | None = None,
    api_key: str | None = None,
) -> dict[str, dict[str, Any]]:
    """Rate unique items (``id, question, gold_answer, model_answer``) in batches.

    Results are appended to ``cache_path`` (JSONL) after every successful call, so an
    interrupted run (quota, network) resumes where it stopped.  Returns ``{id: rating}``.
    """
    caller = judge_fn or (
        lambda msgs: call_gemini_judge(
            msgs, model=model, api_key=api_key, timeout_s=90.0, max_output_tokens=160 * batch_size
        )
    )
    cache = Path(cache_path)
    cache.parent.mkdir(parents=True, exist_ok=True)
    done: dict[str, dict[str, Any]] = {}
    if cache.is_file():
        for line in cache.read_text(encoding="utf-8").splitlines():
            if line.strip():
                row = json.loads(line)
                done[row["id"]] = row
    todo = [it for it in items if it["id"] not in done]
    calls = 0
    for start in range(0, len(todo), batch_size):
        if max_calls is not None and calls >= max_calls:
            break
        batch = todo[start : start + batch_size]
        ids = [it["id"] for it in batch]
        try:
            parsed = parse_batch_judge_response(caller(build_batch_judge_messages(batch)), ids)
        except Exception as exc:  # noqa: BLE001 - keep going, the item stays in todo
            print(f"[judge] batch {start // batch_size} failed: {exc}")
            calls += 1
            if delay_s:
                time.sleep(delay_s)
            continue
        with cache.open("a", encoding="utf-8") as f:
            for rid, val in parsed.items():
                row = {"id": rid, "judge_model": model, **val}
                done[rid] = row
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
        calls += 1
        if delay_s and start + batch_size < len(todo):
            time.sleep(delay_s)
    return done
