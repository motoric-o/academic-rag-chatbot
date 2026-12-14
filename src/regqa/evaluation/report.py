"""Automated evaluation report & Markdown/JSON table generator.

Owner: Member B (see docs/project_spec.md §11.7, §13, Milestone M6/M8).
"""

from __future__ import annotations

import hashlib
import json
import subprocess
from collections import Counter, defaultdict
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from importlib.metadata import version
from pathlib import Path
from typing import Any

from regqa.evaluation.abstention import evaluate_abstention_batch
from regqa.evaluation.citation import evaluate_citation_batch
from regqa.evaluation.efficiency import (
    EfficiencySummary,
    compute_efficiency_summary,
    format_efficiency_markdown,
)
from regqa.evaluation.keyfact import evaluate_keyfact_batch
from regqa.evaluation.stats import bootstrap_ci, compare_systems_pairwise

# Exploratory demo-suitability thresholds (spec §11.7; operational choices, not results)
SUCCESS_TARGETS: dict[str, tuple[str, float]] = {
    "strict_correctness": (">=", 0.80),
    "faithfulness": (">=", 0.90),
    "format_ok_rate": (">=", 0.95),
    "abstention_recall": (">=", 0.80),
    "over_abstention_rate": ("<=", 0.10),
}


def _read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as handle:
        for line in handle:
            stripped = line.strip()
            if stripped:
                rows.append(json.loads(stripped))
    return rows


def _file_sha256(path: Path) -> str | None:
    if not path.is_file():
        return None
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _git_commit() -> str | None:
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        return out or None
    except Exception:
        return None


def check_success_targets(metrics: Mapping[str, float | None]) -> dict[str, dict[str, Any]]:
    """Evaluate exploratory §11.7 demo-suitability targets."""
    checks: dict[str, dict[str, Any]] = {}
    for name, (op, threshold) in SUCCESS_TARGETS.items():
        val = metrics.get(name)
        if val is None:
            passed: bool | None = None
        elif op == ">=":
            passed = val >= threshold
        else:
            passed = val <= threshold
        checks[name] = {
            "value": val,
            "operator": op,
            "target": threshold,
            "meets_target": passed,
        }
    return checks


def _canonical_qid(qid: str, eval_by_qid: Mapping[str, Any]) -> str:
    if qid.startswith("draft_b_") and qid not in eval_by_qid:
        canonical = "dev_b_" + qid.removeprefix("draft_b_")
        if canonical in eval_by_qid:
            return canonical
    return qid


def _select_repeats(
    predictions: Sequence[Mapping[str, Any]],
) -> list[Mapping[str, Any]]:
    """Keep one result per logged repeat, preferring a response over a failed retry."""
    selected = []
    repeat_positions = {}
    for row in predictions:
        repeat = row.get("repeat_idx")
        if repeat is None:
            selected.append(row)
            continue
        key = (row["qid"], repeat)
        position = repeat_positions.setdefault(key, len(selected))
        if position == len(selected):
            selected.append(row)
        elif row.get("error") is None or selected[position].get("error") is not None:
            selected[position] = row
    return selected


def _metric_intervals(
    kf_details: Sequence[Mapping[str, Any]],
    citation_details: Sequence[Mapping[str, Any]],
    predictions: Sequence[Mapping[str, Any]],
    eval_by_qid: Mapping[str, Mapping[str, Any]],
    *,
    n_resamples: int,
    seed: int,
) -> dict[str, Any]:
    """Resample questions after averaging that question's eligible repeats."""
    metrics: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))

    def record(metric: str, qid: str, value: float | None) -> None:
        if value is not None:
            metrics[metric][qid].append(value)

    for score in kf_details:
        qid = score["qid"]
        record("strict_correctness", qid, score["strict_correct"])
        record("format_ok_rate", qid, score["format_ok"])
        record("soft_keyfact_recall", qid, score["soft_recall"])
    for score in citation_details:
        qid = score["qid"]
        record("citation_precision", qid, score["precision"])
        record("citation_recall", qid, score["recall"])
        record("invalid_citation_rate", qid, score["has_invalid_citation"])

    by_qid = defaultdict(list)
    for prediction in predictions:
        by_qid[prediction["qid"]].append(prediction)
    for qid, rows in by_qid.items():
        rates = evaluate_abstention_batch(rows, eval_by_qid)
        record("abstention_recall", qid, rates.recall)
        record("over_abstention_rate", qid, rates.over_abstention_rate)
        record("false_answer_rate", qid, rates.false_answer_rate)

    return {
        metric: bootstrap_ci(
            [sum(values) / len(values) for values in questions.values()],
            n_resamples=n_resamples,
            seed=seed,
        ).to_dict()
        for metric, questions in metrics.items()
    }


def evaluate_run(
    predictions_path: str | Path,
    eval_by_qid: Mapping[str, Mapping[str, Any]],
    contexts_by_qid: Mapping[str, Mapping[str, Any]] | None = None,
    *,
    top_k_context: int = 4,
    n_resamples: int = 2000,
    seed: int = 42,
) -> dict[str, Any]:
    """Compute all deterministic + efficiency metrics for a single predictions.jsonl file."""
    pred_path = Path(predictions_path)
    predictions = [
        {**row, "qid": _canonical_qid(str(row.get("qid", "")), eval_by_qid)}
        for row in _read_jsonl(pred_path)
    ]
    return _evaluate_predictions(
        pred_path,
        predictions,
        eval_by_qid,
        contexts_by_qid,
        top_k_context=top_k_context,
        n_resamples=n_resamples,
        seed=seed,
    )


def _evaluate_predictions(
    pred_path: Path,
    predictions: Sequence[Mapping[str, Any]],
    eval_by_qid: Mapping[str, Mapping[str, Any]],
    contexts_by_qid: Mapping[str, Mapping[str, Any]] | None,
    *,
    top_k_context: int,
    n_resamples: int,
    seed: int,
) -> dict[str, Any]:
    if not predictions:
        raise ValueError(f"{pred_path}: predictions file is empty")

    n_saved_rows = len(predictions)
    predictions = _select_repeats(predictions)
    model_name = str(predictions[0].get("model", pred_path.parent.name))
    precision = str(predictions[0].get("precision", "unknown"))
    system_id = f"{model_name} ({precision})"

    kf = evaluate_keyfact_batch(predictions, eval_by_qid)
    # Service errors count in strict correctness and format validity. Abstention
    # and citations describe responses the model actually returned.
    responses = [
        row for row in predictions if row.get("error") is None and row["qid"] in eval_by_qid
    ]
    abst = evaluate_abstention_batch(responses, eval_by_qid, contexts_by_qid)
    cit = (
        evaluate_citation_batch(
            responses, eval_by_qid, contexts_by_qid, top_k_context=top_k_context
        )
        if contexts_by_qid
        else None
    )
    eff = compute_efficiency_summary(predictions, model=model_name, precision=precision)

    intervals = _metric_intervals(
        kf["details"],
        cit["details"] if cit else [],
        responses,
        eval_by_qid,
        n_resamples=n_resamples,
        seed=seed,
    )
    n_responded = len({row["qid"] for row in responses})

    # Optional NLI faithfulness sidecar (written by scripts/evaluate.py)
    faithfulness_val: float | None = None
    faith_sidecar = pred_path.parent / "faithfulness_results.json"
    if faith_sidecar.is_file():
        faith_data = json.loads(faith_sidecar.read_text(encoding="utf-8"))
        if faith_data.get("mean_faithfulness") is not None:
            faithfulness_val = round(float(faith_data["mean_faithfulness"]), 4)

    targets = check_success_targets(
        {
            "strict_correctness": kf["strict_correctness"],
            "faithfulness": faithfulness_val,
            "format_ok_rate": kf["format_ok_rate"],
            "abstention_recall": abst.recall,
            "over_abstention_rate": abst.over_abstention_rate,
        }
    )

    return {
        "system_id": system_id,
        "model": model_name,
        "precision": precision,
        "predictions_path": str(pred_path),
        "predictions_sha256": _file_sha256(pred_path),
        "n_predictions": len(predictions),
        "n_saved_rows": n_saved_rows,
        "n_responses": len(responses),
        "n_questions_responded": n_responded,
        "response_coverage": n_responded / len(eval_by_qid) if eval_by_qid else 0.0,
        "keyfact": {k: v for k, v in kf.items() if k != "details"},
        "strict_correctness_ci": intervals.get("strict_correctness"),
        "metric_intervals": intervals,
        "citation": {k: v for k, v in cit.items() if k != "details"} if cit else None,
        "abstention": abst.to_dict(),
        "efficiency": eff.to_dict(),
        "faithfulness": faithfulness_val,
        "success_targets": targets,
    }


def _fmt_pct(val: float | None) -> str:
    return "n/a" if val is None else f"{val * 100:.1f}%"


def _fmt_interval(interval: Mapping[str, Any] | None) -> str:
    if interval is None:
        return "n/a"
    mean = _fmt_pct(interval["mean"])
    low = _fmt_pct(interval["ci_low"])
    high = _fmt_pct(interval["ci_high"])
    return f"{mean} [{low}, {high}]"


def format_report_markdown(report: Mapping[str, Any]) -> str:
    """Render headline, abstention, efficiency, and pairwise statistics tables in Markdown."""
    systems: list[dict[str, Any]] = list(report["systems"])
    lines: list[str] = [
        "# Evaluation Report",
        "",
        f"- **Generated (UTC):** {report['provenance']['timestamp_utc']}",
        f"- **Git commit:** `{report['provenance']['git_commit'] or 'unknown'}`",
        f"- **Eval set:** `{report['provenance']['eval_path']}` "
        f"(SHA-256: `{report['provenance']['eval_sha256'] or 'n/a'}`)",
        "",
        f"- **Split:** {report['provenance']['split'] or 'all'} "
        f"({report['provenance']['n_questions']} questions)",
        "",
        "## Headline Quality Metrics",
        "",
        "Each estimate and 95% CI uses questions as the resampling unit. "
        "Eligible repeats are averaged within each question. Coverage counts questions "
        "with at least one successful response. Citation and abstention metrics "
        "use returned responses.",
        "",
        "| System | n | Coverage | Strict Correctness | Soft Recall | "
        "Format OK | Cit. Prec | Cit. Rec | Invalid Cit. |",
        "|---|---:|---:|---|---:|---:|---:|---:|---:|",
    ]

    for s in systems:
        ci = s["metric_intervals"]
        lines.append(
            f"| {s['system_id']} | {s['n_questions_responded']} | "
            f"{_fmt_pct(s['response_coverage'])} | "
            f"{_fmt_interval(ci.get('strict_correctness'))} | "
            f"{_fmt_interval(ci.get('soft_keyfact_recall'))} | "
            f"{_fmt_interval(ci.get('format_ok_rate'))} | "
            f"{_fmt_interval(ci.get('citation_precision'))} | "
            f"{_fmt_interval(ci.get('citation_recall'))} | "
            f"{_fmt_interval(ci.get('invalid_citation_rate'))} |"
        )

    lines.extend(
        [
            "",
            "## Abstention & Evidence Sufficiency (§11.4)",
            "",
            "| System | Abst. Prec | Abst. Rec | Abst. F1 | False-Answer | "
            "Over-Abst. (All) | Over-Abst. (Evid=True) | Over-Abst. (Evid=False) |",
            "|---|---:|---:|---:|---:|---:|---:|---:|",
        ]
    )
    for s in systems:
        a = s["abstention"]
        ci = s["metric_intervals"]
        lines.append(
            f"| {s['system_id']} | {_fmt_pct(a['precision'])} | "
            f"{_fmt_interval(ci.get('abstention_recall'))} | "
            f"{_fmt_pct(a['f1'])} | {_fmt_interval(ci.get('false_answer_rate'))} | "
            f"{_fmt_interval(ci.get('over_abstention_rate'))} | "
            f"{_fmt_pct(a['over_abstention_with_evidence'])} | "
            f"{_fmt_pct(a['over_abstention_without_evidence'])} |"
        )

    eff_objs = [EfficiencySummary(**s["efficiency"]) for s in systems]
    lines.extend(["", "## Efficiency (§11.5)", "", format_efficiency_markdown(eff_objs)])

    pairwise: list[dict[str, Any]] = list(report.get("pairwise_stats") or [])
    if pairwise:
        lines.extend(
            [
                "",
                "## Pairwise Comparisons (Exact McNemar + Holm Correction & Flips, §11.6)",
                "",
                "The paired CI uses mean correctness across repeats. McNemar and flips "
                "use per-question majority correctness. Holm adjusts McNemar p-values "
                "across the displayed pairs. Repeat instability measures the fraction of "
                "repeated questions with both outcomes.",
                "",
                "| System A | System B | Paired n | Diff (B - A) | 95% CI | McNemar p | Holm p | "
                "C->W | W->C | Repeat A | Repeat B | Status |",
                "|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---|",
            ]
        )
        for p in pairwise:
            b = p["paired_bootstrap"]
            m = p["mcnemar"]
            f = p["flips"]
            status = "CI includes zero" if b["is_inconclusive"] else "CI excludes zero"
            lines.append(
                f"| {p['system_a']} | {p['system_b']} | {b['n_paired']} | {b['mean_diff']:+.4f} | "
                f"[{b['ci_low']:+.4f}, {b['ci_high']:+.4f}] | {m['p_value']:.4f} | "
                f"{m['p_value_holm']:.4f} | {f['correct_to_wrong']} | {f['wrong_to_correct']} | "
                f"{_fmt_pct(f['repeat_instability_a'])} | {_fmt_pct(f['repeat_instability_b'])} | "
                f"{status} |"
            )

    return "\n".join(lines) + "\n"


def build_full_report(
    prediction_paths: Sequence[str | Path],
    eval_path: str | Path,
    *,
    contexts_path: str | Path | None = None,
    split: str | None = None,
    top_k_context: int = 4,
    n_resamples: int = 2000,
    seed: int = 42,
) -> dict[str, Any]:
    """Build complete evaluation report JSON + Markdown tables across systems."""
    eval_p = Path(eval_path)
    eval_by_qid = {
        str(row["id"]): row
        for row in _read_jsonl(eval_p)
        if split is None or row.get("split") == split
    }
    if not eval_by_qid:
        raise ValueError(f"{eval_p}: no evaluation questions for split {split!r}")

    contexts_by_qid = None
    if contexts_path is not None:
        context_rows = _read_jsonl(Path(contexts_path))
        contexts_by_qid = {str(row["qid"]): row for row in context_rows}
        for row in context_rows:
            canonical = _canonical_qid(str(row["qid"]), eval_by_qid)
            contexts_by_qid.setdefault(canonical, row)

    systems = []
    for path in prediction_paths:
        pred_path = Path(path)
        predictions = []
        for row in _read_jsonl(pred_path):
            qid = _canonical_qid(str(row.get("qid", "")), eval_by_qid)
            if qid in eval_by_qid:
                predictions.append({**row, "qid": qid})
        if not predictions:
            continue
        if contexts_by_qid is not None:
            missing = {row["qid"] for row in predictions} - contexts_by_qid.keys()
            if missing:
                raise ValueError(
                    f"{pred_path}: {contexts_path} missing context for {len(missing)} "
                    f"question(s), including {min(missing)}"
                )
        systems.append(
            _evaluate_predictions(
                pred_path,
                predictions,
                eval_by_qid,
                contexts_by_qid,
                top_k_context=top_k_context,
                n_resamples=n_resamples,
                seed=seed,
            )
        )
    if not systems:
        label = f" ({split})" if split else ""
        raise ValueError(f"No saved predictions match the evaluation questions in {eval_p}{label}")

    id_counts = Counter(system["system_id"] for system in systems)
    for system in systems:
        system_id = system["system_id"]
        if id_counts[system_id] > 1:
            system["system_id"] = f"{system_id} [{system['predictions_path']}]"

    binary_map = {s["system_id"]: s["keyfact"]["per_question_binary"] for s in systems}
    repeat_map = {s["system_id"]: s["keyfact"]["per_question_runs"] for s in systems}
    pairwise = compare_systems_pairwise(
        binary_map,
        system_repeats=repeat_map,
        n_resamples=n_resamples,
        seed=seed,
    )
    return {
        "provenance": {
            "timestamp_utc": datetime.now(UTC).isoformat(),
            "git_commit": _git_commit(),
            "eval_path": str(eval_p),
            "eval_sha256": _file_sha256(eval_p),
            "contexts_path": str(contexts_path) if contexts_path else None,
            "contexts_sha256": _file_sha256(Path(contexts_path)) if contexts_path else None,
            "split": split,
            "n_questions": len(eval_by_qid),
            "library_versions": {name: version(name) for name in ("numpy", "scipy")},
            "n_resamples": n_resamples,
            "seed": seed,
        },
        "systems": systems,
        "pairwise_stats": pairwise,
    }


def write_report(report: Mapping[str, Any], output_dir: str | Path) -> tuple[Path, Path]:
    """Write report_summary.json and report_tables.md to output_dir."""
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)
    json_path = out / "report_summary.json"
    md_path = out / "report_tables.md"
    json_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(format_report_markdown(report), encoding="utf-8")
    return json_path, md_path
