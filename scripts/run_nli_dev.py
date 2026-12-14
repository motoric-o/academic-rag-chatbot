"""NLI faithfulness over the DEV runs (Member D, Week 4 roadmap M6).

The test split is scored by ``scripts/evaluate_week4_test.py --faithfulness``.
This script covers the remaining dev outputs named in the roadmap:

* E3 hosted dev (Member C): ``runs/hosted/e3_hosted_dev/*/*/`` – retrieved
  contexts from ``data/cache/full/contexts.jsonl``.
* E4 dev (Member A): ``runs/local/e4_retrieved_dev`` (retrieved contexts from
  ``data/cache/contexts.jsonl``) and ``runs/local/e4_oracle_dev`` (gold passages
  from ``data/cache/contexts_oracle.jsonl``).

E0 closed-book runs have no context, so faithfulness is undefined and skipped.
The predictions use the ``draft_b_XX`` alias for ``dev_b_XX``; both spellings
are resolved. Each run gets a ``faithfulness_results.json`` sidecar; a compact
summary is written to ``results/week4_eval_d/nli_dev_summary.json``.

    REGQA_NLI_MODEL=<local path or hub id> uv run python scripts/run_nli_dev.py
"""

# ruff: noqa: E501
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "src"))

from regqa.evaluation import faithfulness as F  # noqa: E402
from regqa.evaluation.faithfulness import evaluate_faithfulness_batch  # noqa: E402

OUT = PROJECT_ROOT / "results" / "week4_eval_d" / "nli_dev_summary.json"
TOP_K_CONTEXT = 4

GROUPS = [
    ("E3 hosted dev", "runs/hosted/e3_hosted_dev", "data/cache/full/contexts.jsonl"),
    ("E4 retrieved dev", "runs/local/e4_retrieved_dev", "data/cache/contexts.jsonl"),
    ("E4 oracle dev", "runs/local/e4_oracle_dev", "data/cache/contexts_oracle.jsonl"),
]


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    return [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]


def load_contexts(path: Path) -> dict[str, dict[str, Any]]:
    out: dict[str, dict[str, Any]] = {}
    for row in load_jsonl(path):
        qid = str(row["qid"])
        out[qid] = row
        for a, b in (("dev_b_", "draft_b_"), ("draft_b_", "dev_b_")):
            if qid.startswith(a):
                out.setdefault(b + qid.removeprefix(a), row)
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--threshold", type=float, default=0.5)
    args = ap.parse_args()

    summary: dict[str, Any] = {"threshold": args.threshold, "runs": []}
    for label, root, ctx_path in GROUPS:
        contexts = load_contexts(PROJECT_ROOT / ctx_path)
        for pred_path in sorted((PROJECT_ROOT / root).glob("*/*/predictions.jsonl")):
            rows = load_jsonl(pred_path)
            missing = sorted({r["qid"] for r in rows} - set(contexts))
            if missing:
                raise SystemExit(f"{pred_path}: no context for {missing[:5]}")
            print(
                f"[NLI] {label}: {pred_path.parent.relative_to(PROJECT_ROOT)} ({len(rows)})",
                flush=True,
            )
            side = pred_path.parent / "faithfulness_results.json"
            old = json.loads(side.read_text(encoding="utf-8")) if side.is_file() else {}
            if (
                old.get("nli_model") == F.NLI_MODEL_LABEL
                and old.get("premise_mode") == F.PREMISE_MODE
            ):
                res = old
            else:
                res = evaluate_faithfulness_batch(
                    rows,
                    threshold=args.threshold,
                    use_model=True,
                    contexts_by_qid=contexts,
                    top_k_context=TOP_K_CONTEXT,
                )
            res["contexts_file"] = ctx_path
            (pred_path.parent / "faithfulness_results.json").write_text(
                json.dumps(res, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
            )
            summary["nli_model"] = res["nli_model"]
            summary["runs"].append(
                {
                    "group": label,
                    "run_dir": str(pred_path.parent.relative_to(PROJECT_ROOT)).replace("\\", "/"),
                    "n": res["num_predictions"],
                    "n_answered": res["n_answered"],
                    "mean_faithfulness": round(res["mean_faithfulness"], 4),
                    "mean_faithfulness_answered": round(res["mean_faithfulness_answered"], 4),
                    "hallucination_rate": round(res["hallucination_rate"], 4),
                }
            )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for r in summary["runs"]:
        print(
            f"{r['group']:<17} {r['run_dir'].split('/')[-2]:<28} faith={r['mean_faithfulness_answered']:.3f} "
            f"halluc={r['hallucination_rate']:.3f} n={r['n']}"
        )


if __name__ == "__main__":
    main()
