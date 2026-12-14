"""Week 4 secondary LLM judge (Gemini) over the 110-question test outputs — Member D.

Rates every UNIQUE (question, answer) pair once (local Qwen3 repeats are identical, so
4,620 predictions collapse to far fewer judge items), in batches of 8 answers per call,
resumable through ``results/week4_eval_d/judge_cache.jsonl``.

Because human rating was waived (docs/CONTRACT_CHANGES.md 2026-12-10), the judge is
validated against Member B's deterministic strict key-fact correctness instead:
Cohen's kappa on (judge rating == 2) vs strict_correct, plus the confusion table.

Usage (needs GEMINI_API_KEY in .env; never commit or print it):
    uv run --extra gemini python scripts/run_judge_week4.py            # all unique answers
    uv run python scripts/run_judge_week4.py --max-calls 200           # stay inside a daily quota
    uv run python scripts/run_judge_week4.py --dry-run                 # pipeline check, no API
Then re-run ``scripts/evaluate_week4_test.py`` so the dashboard picks the judge up.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "src"))
sys.path.insert(0, str(PROJECT_ROOT / "scripts"))

from evaluate_week4_test import EVAL_SET, OUT_DIR, SYSTEMS, load_jsonl  # noqa: E402
from regqa.evaluation.judge import cohens_kappa, run_batched_judge  # noqa: E402


def item_id(qid: str, answer: str) -> str:
    return hashlib.sha1(f"{qid}\n{answer}".encode()).hexdigest()[:14]


def main() -> None:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("--model", default="gemini-2.5-flash-lite")
    ap.add_argument("--batch-size", type=int, default=8)
    ap.add_argument(
        "--delay", type=float, default=4.0, help="seconds between calls (free-tier RPM)"
    )
    ap.add_argument("--max-calls", type=int, default=None)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument(
        "--cache-only",
        action="store_true",
        help="no API calls: aggregate ratings already in judge_cache.jsonl (e.g. in-session judge)",
    )
    args = ap.parse_args()

    try:
        from dotenv import load_dotenv

        load_dotenv(PROJECT_ROOT / ".env")
    except ImportError:
        pass

    eval_by_qid = {r["id"]: r for r in load_jsonl(EVAL_SET) if r["split"] == "test"}
    import gzip

    with gzip.open(OUT_DIR / "per_prediction.jsonl.gz", "rt", encoding="utf-8") as f:
        per_pred = {
            (r["system"], r["qid"], r["repeat_idx"]): r
            for r in (json.loads(line) for line in f if line.strip())
        }
    items: dict[str, dict[str, str]] = {}
    pred_to_item: dict[tuple[str, str, int], str] = {}
    for s in SYSTEMS:
        for row in load_jsonl(PROJECT_ROOT / s["dir"] / "predictions.jsonl"):
            if row["qid"] not in eval_by_qid or row.get("error") is not None:
                continue
            parsed = row.get("parsed") or {}
            answer = (
                "NOT_FOUND"
                if parsed.get("abstained")
                else str(parsed.get("answer_text", "")).strip()
            )
            if not answer:
                answer = "(empty / unparseable output)"
            iid = item_id(row["qid"], answer)
            pred_to_item[(s["key"], row["qid"], int(row.get("repeat_idx") or 0))] = iid
            if iid not in items:
                q = eval_by_qid[row["qid"]]
                items[iid] = {
                    "id": iid,
                    "question": q["question"],
                    "gold_answer": q["gold_answer"]
                    if q["answerable"]
                    else f"NOT_FOUND - the handbook does not contain this. ({q['gold_answer']})",
                    "model_answer": answer[:1200],
                }
    print(f"{len(pred_to_item)} predictions -> {len(items)} unique judge items")

    fake = (
        (
            lambda msgs: json.dumps(
                [
                    {"id": x["id"], "rating": 1, "rationale": "DRY_RUN"}
                    for x in json.loads(msgs[-1]["content"].split("ITEMS:\n", 1)[1])
                ]
            )
        )
        if args.dry_run
        else None
    )
    cache = OUT_DIR / ("judge_cache_dryrun.jsonl" if args.dry_run else "judge_cache.jsonl")
    done = run_batched_judge(
        list(items.values()),
        cache_path=cache,
        judge_fn=fake,
        model=args.model,
        batch_size=args.batch_size,
        delay_s=0.0 if args.dry_run else args.delay,
        max_calls=0 if args.cache_only else args.max_calls,
    )
    judge_models = Counter(str(done[i].get("judge_model", args.model)) for i in items if i in done)
    methods = Counter(str(done[i].get("method", "llm")) for i in items if i in done)

    per_system: dict[str, dict] = {}
    for s in SYSTEMS:
        ratings, strict = [], []
        for (sk, qid, rep), iid in pred_to_item.items():
            if sk != s["key"] or iid not in done:
                continue
            ratings.append(done[iid]["rating"])
            strict.append(bool(per_pred[(sk, qid, rep)]["strict_correct"]))
        if not ratings:
            continue
        dist = Counter(ratings)
        judge_full = [r == 2 for r in ratings]
        agree = sum(a == b for a, b in zip(judge_full, strict, strict=True)) / len(ratings)
        try:
            kappa = round(cohens_kappa([int(x) for x in judge_full], [int(x) for x in strict]), 4)
        except ValueError:
            kappa = None
        per_system[s["key"]] = {
            "n_rated": len(ratings),
            "mean_rating": round(sum(ratings) / len(ratings), 4),
            "full_correct_rate": round(dist[2] / len(ratings), 4),
            "distribution": {str(k): dist.get(k, 0) for k in (0, 1, 2)},
            "agreement_with_strict": round(agree, 4),
            "kappa_with_strict": kappa,
        }
    by_class: dict[str, Counter] = defaultdict(Counter)
    for key, iid in pred_to_item.items():
        if iid in done:
            by_class[per_pred[key]["answer_class"]][done[iid]["rating"]] += 1
    out = {
        "judge_model": (", ".join(judge_models) if judge_models else args.model)
        + (" (DRY RUN)" if args.dry_run else ""),
        "rating_method_counts": dict(methods),
        "validated_against": (
            "strict key-fact correctness (human rating waived, CONTRACT_CHANGES 2026-12-10)"
        ),
        "n_unique_items": len(items),
        "n_items_rated": sum(1 for i in items if i in done),
        "n_predictions": len(pred_to_item),
        "per_system": per_system,
        "rating_by_answer_class": {k: dict(v) for k, v in by_class.items()},
    }
    target = OUT_DIR / ("judge_ratings_dryrun.json" if args.dry_run else "judge_ratings.json")
    target.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Rated {out['n_items_rated']}/{out['n_unique_items']} unique items -> {target}")


if __name__ == "__main__":
    main()
