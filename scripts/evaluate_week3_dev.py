"""Week 3 dev-split evaluation & error taxonomy runner for Member D.

Evaluates Member A's local dev runs (E0/E4) and Member C's hosted dev runs (E3)
using Member D's evaluation modules (`keyfact`, `citation`, `abstention`,
`error_taxonomy`, `judge`), resolving the `draft_b_XX` -> `dev_b_XX` cache alias.

Outputs:
- results/dev_week3_eval_d/summary.json
- results/dev_week3_eval_d/report.md
- results/human_rating_sheet_week3_dev.csv
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SRC_ROOT = PROJECT_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from regqa.analysis.error_taxonomy import (  # noqa: E402
    classify_errors,
    compute_error_taxonomy,
)
from regqa.evaluation.abstention import evaluate_abstention_batch  # noqa: E402
from regqa.evaluation.citation import evaluate_citation_batch  # noqa: E402
from regqa.evaluation.judge import create_rating_sheet_template  # noqa: E402
from regqa.evaluation.keyfact import evaluate_keyfact_batch  # noqa: E402


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    """Read non-empty JSON lines from a file."""
    return [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def load_contexts_with_alias(path: Path) -> dict[str, dict[str, Any]]:
    """Load retrieval cache keyed by qid, aliasing legacy `draft_b_XX` -> `dev_b_XX`."""
    mapping: dict[str, dict[str, Any]] = {}
    for row in load_jsonl(path):
        qid = str(row["qid"])
        mapping[qid] = row
        if qid.startswith("draft_b_"):
            mapping["dev_b_" + qid.removeprefix("draft_b_")] = row
    return mapping


def discover_dev_runs() -> list[tuple[str, str, Path, str | None]]:
    """Discover Week 3 local (E0/E4) and hosted (E3) dev prediction files."""
    targets: list[tuple[str, str, Path, str | None]] = []

    hosted_root = PROJECT_ROOT / "runs" / "hosted" / "e3_hosted_dev"
    if hosted_root.is_dir():
        for pred_file in sorted(hosted_root.glob("*/20261204_dev/predictions.jsonl")):
            model_dir = pred_file.parent.parent.name
            targets.append(("e3_hosted_dev", model_dir, pred_file, "retrieved"))

    local_root = PROJECT_ROOT / "runs" / "local"
    if local_root.is_dir():
        for exp_name, cache_kind in (
            ("e0_closed_book", None),
            ("e4_oracle_dev", "oracle"),
            ("e4_retrieved_dev", "retrieved"),
        ):
            exp_dir = local_root / exp_name
            if not exp_dir.is_dir():
                continue
            for pred_file in sorted(exp_dir.glob("*/*/predictions.jsonl")):
                model_dir = pred_file.parent.parent.name
                targets.append((exp_name, model_dir, pred_file, cache_kind))

    return targets


def evaluate_run(
    exp_name: str,
    model_dir: str,
    pred_path: Path,
    eval_set: dict[str, dict[str, Any]],
    contexts_by_kind: dict[str, dict[str, dict[str, Any]]],
    cache_kind: str | None,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Compute metrics and error taxonomy for a single predictions JSONL file."""
    predictions = load_jsonl(pred_path)
    contexts = contexts_by_kind.get(cache_kind) if cache_kind else None

    kf = evaluate_keyfact_batch(predictions, eval_set)
    abst = evaluate_abstention_batch(predictions, eval_set, contexts)
    cit = evaluate_citation_batch(predictions, eval_set, contexts) if contexts else None

    annotations = [
        classify_errors(pred, eval_set.get(pred.get("qid", ""), {}))
        for pred in predictions
    ]
    taxonomy = compute_error_taxonomy(annotations)

    by_type: dict[str, dict[str, Any]] = {}
    for qtype in sorted({eval_set[p["qid"]]["type"] for p in predictions if p.get("qid") in eval_set}):
        sub = [p for p in predictions if eval_set.get(p.get("qid", ""), {}).get("type") == qtype]
        sub_kf = evaluate_keyfact_batch(sub, eval_set)
        by_type[qtype] = {
            "n": len(sub),
            "strict_correctness": sub_kf["strict_correctness"],
            "soft_keyfact_recall": sub_kf["soft_keyfact_recall"],
            "format_ok_rate": sub_kf["format_ok_rate"],
        }

    result = {
        "experiment": exp_name,
        "model_dir": model_dir,
        "predictions_file": pred_path.relative_to(PROJECT_ROOT).as_posix(),
        "n_predictions": len(predictions),
        "keyfact": kf,
        "citation": cit,
        "abstention": abst.to_dict(),
        "error_taxonomy": taxonomy,
        "by_question_type": by_type,
    }
    return result, predictions


def build_markdown_report(runs: list[dict[str, Any]]) -> str:
    """Format a summary Markdown report covering metrics and error taxonomy."""
    lines = [
        "# Week 3 Dev-Split Evaluation & Error Taxonomy Report (Member D)",
        "",
        "Evaluated across Member A's local dev runs (`runs/local/`) and Member C's hosted dev runs (`runs/hosted/e3_hosted_dev/`).",
        "",
        "## 1. Overall Metrics Comparison",
        "",
        "| Experiment | Model | N | Strict Correct | Soft Recall | Format OK | Cit Prec | Cit Rec | Abst Recall | False Ans | Error Rate |",
        "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in runs:
        kf = r["keyfact"]
        cit = r["citation"]
        abst = r["abstention"]
        tax = r["error_taxonomy"]
        cit_p = f"{cit['citation_precision']:.1%}" if cit and cit["citation_precision"] is not None else "N/A"
        cit_r = f"{cit['citation_recall']:.1%}" if cit and cit["citation_recall"] is not None else "N/A"
        abst_r = f"{abst['recall']:.1%}" if abst["recall"] is not None else "N/A"
        fa_r = f"{abst['false_answer_rate']:.1%}" if abst["false_answer_rate"] is not None else "N/A"
        lines.append(
            f"| `{r['experiment']}` | `{r['model_dir']}` | {r['n_predictions']} | "
            f"{kf['strict_correctness']:.1%} | {kf['soft_keyfact_recall']:.1%} | {kf['format_ok_rate']:.1%} | "
            f"{cit_p} | {cit_r} | {abst_r} | {fa_r} | {tax['error_rate']:.1%} |"
        )

    lines.extend(["", "## 2. Error Taxonomy Breakdown", ""])
    lines.append("| Experiment | Model | Missing Key Fact | Partial Answer | Over-Abstention | False Answer | Format Failure | Invalid Cit |")
    lines.append("|---|---|---:|---:|---:|---:|---:|---:|")
    for r in runs:
        c = r["error_taxonomy"]["category_counts"]
        lines.append(
            f"| `{r['experiment']}` | `{r['model_dir']}` | "
            f"{c.get('missing_key_fact', 0)} | {c.get('partial_answer', 0)} | "
            f"{c.get('over_abstention', 0)} | {c.get('false_answer', 0)} | "
            f"{c.get('format_failure', 0)} | {c.get('invalid_citation', 0)} |"
        )

    target_runs = [r for r in runs if r["experiment"] == "e3_hosted_dev"]
    section_label = "E3 Hosted Dev"
    if not target_runs:
        target_runs = [r for r in runs if r["experiment"] == "e4_retrieved_dev"]
        section_label = "E4 Retrieved Local Dev"
    if target_runs:
        lines.extend(["", f"## 3. Reliability by Question Type (Strict Correctness — {section_label})", ""])
        qtypes = sorted({qt for r in target_runs for qt in r["by_question_type"]})
        lines.append("| Model | " + " | ".join(qtypes) + " |")
        lines.append("|---|" + "|".join(["---:"] * len(qtypes)) + "|")
        for r in target_runs:
            vals = [
                f"{r['by_question_type'][qt]['strict_correctness']:.1%}"
                if qt in r["by_question_type"]
                else "N/A"
                for qt in qtypes
            ]
            lines.append(f"| `{r['model_dir']}` | " + " | ".join(vals) + " |")

    return "\n".join(lines) + "\n"


def main() -> None:
    eval_path = PROJECT_ROOT / "data" / "eval" / "eval_set.jsonl"
    eval_set = {row["id"]: row for row in load_jsonl(eval_path)}

    contexts_by_kind = {
        "retrieved": load_contexts_with_alias(PROJECT_ROOT / "data" / "cache" / "contexts.jsonl"),
        "oracle": load_contexts_with_alias(PROJECT_ROOT / "data" / "cache" / "contexts_oracle.jsonl"),
    }

    run_summaries: list[dict[str, Any]] = []
    rating_candidates: list[dict[str, Any]] = []

    for exp_name, model_dir, pred_path, cache_kind in discover_dev_runs():
        summary, preds = evaluate_run(
            exp_name, model_dir, pred_path, eval_set, contexts_by_kind, cache_kind
        )
        run_summaries.append(summary)

        # Sample run_1 predictions from E3 hosted & E4 retrieved local for human rating sheet (M7)
        if exp_name in ("e3_hosted_dev", "e4_retrieved_dev"):
            run1_preds = [p for p in preds if p.get("run_id") in ("run_1", "run_01", 1)][:20]
            if not run1_preds:
                run1_preds = preds[:20]
            for p in run1_preds:
                parsed = p.get("parsed") or {}
                rating_candidates.append(
                    {
                        "qid": p.get("qid", ""),
                        "model": p.get("model", model_dir),
                        "precision": p.get("precision", ""),
                        "answer_text": parsed.get("answer_text", p.get("raw_output", "")),
                    }
                )

    out_dir = PROJECT_ROOT / "results" / "dev_week3_eval_d"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "summary.json").write_text(
        json.dumps({"runs": run_summaries}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    (out_dir / "report.md").write_text(
        build_markdown_report(run_summaries),
        encoding="utf-8",
    )

    sheet_path = PROJECT_ROOT / "results" / "human_rating_sheet_week3_dev.csv"
    create_rating_sheet_template(sheet_path, rating_candidates)

    print(f"Evaluated {len(run_summaries)} runs ({sum(r['n_predictions'] for r in run_summaries)} predictions).")
    print(f"Wrote {out_dir / 'summary.json'}")
    print(f"Wrote {out_dir / 'report.md'}")
    print(f"Wrote {sheet_path} ({len(rating_candidates)} rows)")


if __name__ == "__main__":
    main()
