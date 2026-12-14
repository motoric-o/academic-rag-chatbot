# ruff: noqa: E501  (markdown table rows are long by nature)
"""Week 4 Member D evaluation on the locked 110-question TEST split (E1/E2/E3, 14 systems).

Owner: Member D (Teofilus Juan Puapadang).  Roadmap Week 4 tasks for Member D:
  1. NLI faithfulness (``faithfulness.py``) + Gemini judge (``judge.py``) on real outputs (M6).
  2. E5 reliability: question type, format compliance, abstention, error taxonomy.
  3. Data for verifying Chat / Sources / Compare / Telemetry / Eval dashboard on real replay.

Plus the Member D additions requested for the final app:
  * processing-entry audit (re-parse every raw output with ``generation/parser.py``),
  * answer-class mapping (K0-K9, see ``analysis/answer_classes.py``),
  * source attribution to Bab / Halaman / Baris of the Indonesian PDF,
  * answer efficiency (length vs completeness).

Outputs (all regenerated, never hand-edited):
  results/week4_eval_d/summary.json          full machine-readable summary
  results/week4_eval_d/report.md             human-readable tables (Indonesian)
  results/week4_eval_d/per_prediction.jsonl.gz  4,620 rows: class, scores, attribution
  results/week4_eval_d/e5_by_type.csv        E5 strict correctness by system x type
  results/week4_eval_d/processing_audit.json parser re-check & completeness audit
  frontend/src/data/week4Results.json        compact bundle for the "Hasil Uji" page
  frontend/src/data/sourceLocator.json       EN sentence -> Bab/Hal/Baris lookup for Sources

Usage:
  uv run python scripts/evaluate_week4_test.py                 # deterministic part (CPU, ~1 min)
  uv run python scripts/evaluate_week4_test.py --faithfulness  # + NLI (needs HF model download)
  uv run python scripts/evaluate_week4_test.py --judge         # + Gemini judge (needs GEMINI_API_KEY)
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SRC_ROOT = PROJECT_ROOT / "src"
if str(SRC_ROOT) not in sys.path:
    sys.path.insert(0, str(SRC_ROOT))

from regqa.analysis.answer_classes import (  # noqa: E402
    ANSWER_CLASSES,
    CLASS_ORDER,
    ClassifiedAnswer,
    assign_class,
    attribute_answer,
    class_distribution,
    efficiency_summary,
    soft_abstention_kind,
    word_count,
)
from regqa.analysis.error_taxonomy import (  # noqa: E402
    ERROR_CATEGORIES,
    classify_errors,
    compute_error_taxonomy,
)
from regqa.analysis.source_locator import export_frontend_locator, load_section_lines  # noqa: E402
from regqa.evaluation.citation import score_citations  # noqa: E402
from regqa.evaluation.keyfact import score_key_facts  # noqa: E402
from regqa.evaluation.stats import bootstrap_ci  # noqa: E402
from regqa.generation.parser import parse_output  # noqa: E402

OUT_DIR = PROJECT_ROOT / "results" / "week4_eval_d"
FRONTEND_DATA = PROJECT_ROOT / "frontend" / "src" / "data"
EVAL_SET = PROJECT_ROOT / "data" / "eval" / "eval_set.jsonl"
CONTEXTS = PROJECT_ROOT / "data" / "cache" / "full" / "contexts.jsonl"
TOP_K_CONTEXT = 4

# (run directory, display label, family, total params B, active params B, precision,
#  where it ran, experiment memberships)  — experiment design from configs/experiments/*.yaml
SYSTEMS: list[dict[str, Any]] = [
    {
        "key": "qwen3-0.6b-4bit",
        "dir": "runs/local/e1_param_ladder/qwen3-0.6b-4bit/e1_rtx3070_v1",
        "size": 0.6,
        "active": 0.6,
        "precision": "4-bit NF4",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E1 L-uniform", "E2"],
    },
    {
        "key": "qwen3-0.6b-fp16",
        "dir": "runs/local/e1_param_ladder/qwen3-0.6b-fp16/e1_rtx3070_v1",
        "size": 0.6,
        "active": 0.6,
        "precision": "fp16",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E1 L-best", "E2"],
    },
    {
        "key": "qwen3-1.7b-4bit",
        "dir": "runs/local/e1_param_ladder/qwen3-1.7b-4bit/e1_rtx3070_v1",
        "size": 1.7,
        "active": 1.7,
        "precision": "4-bit NF4",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E1 L-uniform", "E2"],
    },
    {
        "key": "qwen3-1.7b-8bit",
        "dir": "runs/local/e2_quantization/qwen3-1.7b-8bit/e2_rtx3070_v1",
        "size": 1.7,
        "active": 1.7,
        "precision": "8-bit",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E2"],
    },
    {
        "key": "qwen3-1.7b-fp16",
        "dir": "runs/local/e1_param_ladder/qwen3-1.7b-fp16/e1_rtx3070_v1",
        "size": 1.7,
        "active": 1.7,
        "precision": "fp16",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E1 L-best", "E2"],
    },
    {
        "key": "qwen3-4b-4bit",
        "dir": "runs/local/e1_param_ladder/qwen3-4b-4bit/e1_rtx3070_v1",
        "size": 4.0,
        "active": 4.0,
        "precision": "4-bit NF4",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E1 L-uniform", "E2"],
    },
    {
        "key": "qwen3-4b-8bit",
        "dir": "runs/local/e2_quantization/qwen3-4b-8bit/e2_rtx3070_v1",
        "size": 4.0,
        "active": 4.0,
        "precision": "8-bit",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E2"],
    },
    {
        "key": "qwen3-4b-fp16",
        "dir": "runs/local/e1_param_ladder/qwen3-4b-fp16/e1_colab_v1",
        "size": 4.0,
        "active": 4.0,
        "precision": "fp16",
        "provider": "local",
        "hw": "Colab GPU",
        "exps": ["E1 L-best", "E2"],
    },
    {
        "key": "qwen3-8b-4bit",
        "dir": "runs/local/e1_param_ladder/qwen3-8b-4bit/e1_rtx3070_v1",
        "size": 8.2,
        "active": 8.2,
        "precision": "4-bit NF4",
        "provider": "local",
        "hw": "RTX 3070",
        "exps": ["E1 L-uniform", "E2", "E3"],
    },
    {
        "key": "qwen3-8b-8bit",
        "dir": "runs/local/e1_param_ladder/qwen3-8b-8bit/e1_colab_v1",
        "size": 8.2,
        "active": 8.2,
        "precision": "8-bit",
        "provider": "local",
        "hw": "Colab GPU",
        "exps": ["E1 L-best", "E2", "E3"],
    },
    {
        "key": "qwen3-8b-fp16",
        "dir": "runs/local/e1_param_ladder/qwen3-8b-fp16/e1_colab_v1",
        "size": 8.2,
        "active": 8.2,
        "precision": "fp16",
        "provider": "local",
        "hw": "Colab GPU",
        "exps": ["E1 (tambahan)", "E3"],
    },
    {
        "key": "gpt-oss-20b",
        "dir": "runs/hosted/e3_hosted_test/hosted_groq_gpt_oss_20b/20261211_test",
        "size": 20.91,
        "active": 3.61,
        "precision": "MXFP4",
        "provider": "groq",
        "hw": "Groq (hosted)",
        "exps": ["E3"],
    },
    {
        "key": "gpt-oss-120b",
        "dir": "runs/hosted/e3_hosted_test/hosted_groq_gpt_oss_120b/20261211_test",
        "size": 116.83,
        "active": 5.13,
        "precision": "MXFP4",
        "provider": "groq",
        "hw": "Groq (hosted)",
        "exps": ["E3"],
    },
    {
        "key": "qwen3.8-27b",
        "dir": "runs/hosted/e3_hosted_test/hosted_groq_qwen_27b/20261211_test",
        "size": 27.0,
        "active": 27.0,
        "precision": "4-bit",
        "provider": "groq",
        "hw": "Groq (hosted)",
        "exps": ["E3"],
    },
]

QTYPE_ORDER = [
    "factual",
    "numeric",
    "procedural",
    "multi_section",
    "conditional",
    "ambiguous",
    "unanswerable",
]
QTYPE_ID = {
    "factual": "Faktual",
    "numeric": "Numerik",
    "procedural": "Prosedural",
    "multi_section": "Multi-pasal",
    "conditional": "Kondisional",
    "ambiguous": "Ambigu",
    "unanswerable": "Tak terjawab",
}


# ---------------------------------------------------------------------------
#  IO helpers
# ---------------------------------------------------------------------------


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    return [json.loads(x) for x in path.read_text(encoding="utf-8").splitlines() if x.strip()]


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def git_commit() -> str | None:
    try:
        return subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], cwd=PROJECT_ROOT, text=True
        ).strip()
    except (OSError, subprocess.CalledProcessError):
        return None


def pct(x: float | None, digits: int = 1) -> str:
    return "n/a" if x is None else f"{x * 100:.{digits}f}%"


def ci_str(ci: dict[str, Any] | None) -> str:
    if not ci or ci.get("mean") is None:
        return "n/a"
    return f"{pct(ci['mean'])} [{pct(ci['ci_low'])}, {pct(ci['ci_high'])}]"


# ---------------------------------------------------------------------------
#  1. Processing-entry audit
# ---------------------------------------------------------------------------


def audit_processing(
    system: dict[str, Any], rows: list[dict[str, Any]], test_ids: set[str]
) -> dict[str, Any]:
    """Re-parse every raw output and check completeness / contract consistency."""
    mismatches: list[dict[str, Any]] = []
    keys = Counter((r["qid"], r.get("repeat_idx")) for r in rows)
    for r in rows:
        if r.get("error") is not None:
            continue
        fresh = parse_output(r.get("raw_output"))
        stored = r.get("parsed") or {}
        diffs = [
            f
            for f, a, b in (
                ("answer_text", fresh.answer_text, stored.get("answer_text")),
                ("cited_ids", list(fresh.cited_ids), list(stored.get("cited_ids") or [])),
                ("abstained", fresh.abstained, stored.get("abstained")),
                ("format_ok", fresh.format_ok, stored.get("format_ok")),
            )
            if a != b
        ]
        if diffs:
            mismatches.append({"qid": r["qid"], "repeat_idx": r.get("repeat_idx"), "fields": diffs})
    qids = {r["qid"] for r in rows}
    per_q = Counter(r["qid"] for r in rows)
    return {
        "system": system["key"],
        "rows": len(rows),
        "expected_rows": len(test_ids) * 3,
        "questions_covered": len(qids & test_ids),
        "unknown_qids": sorted(qids - test_ids),
        "missing_qids": sorted(test_ids - qids),
        "questions_without_3_repeats": sorted(q for q, n in per_q.items() if n != 3),
        "duplicate_keys": sum(1 for n in keys.values() if n > 1),
        "service_errors": sum(1 for r in rows if r.get("error") is not None),
        "prompt_hash_by_qid": {r["qid"]: str(r.get("prompt_hash")) for r in rows},
        "parser_mismatches": len(mismatches),
        "parser_mismatch_examples": mismatches[:5],
        "format_ok_rows": sum(1 for r in rows if (r.get("parsed") or {}).get("format_ok")),
        "abstained_rows": sum(1 for r in rows if (r.get("parsed") or {}).get("abstained")),
        "predictions_sha256": sha256(PROJECT_ROOT / system["dir"] / "predictions.jsonl"),
    }


# ---------------------------------------------------------------------------
#  2. Per-prediction classification + attribution
# ---------------------------------------------------------------------------


def classify_system(
    system: dict[str, Any],
    rows: list[dict[str, Any]],
    eval_by_qid: dict[str, dict[str, Any]],
    contexts: dict[str, dict[str, Any]],
    sections: Any,
) -> list[ClassifiedAnswer]:
    out: list[ClassifiedAnswer] = []
    attribution_cache: dict[tuple[str, str], tuple[list[dict[str, Any]], str]] = {}
    for r in rows:
        qid = r["qid"]
        item = eval_by_qid[qid]
        ctx = contexts.get(qid, {})
        chunks = list(ctx.get("chunks") or [])[:TOP_K_CONTEXT]
        kf = score_key_facts(r, item)
        cit = score_citations(r, item, chunks, top_k_context=TOP_K_CONTEXT)
        gold = sorted({str(s["section_id"]) for s in item.get("gold_spans") or []})
        hits_gold = bool(set(cit.cited_section_ids) & set(gold)) and any(
            set(map(str, chunks[c - 1].get("section_ids") or [])) & set(gold)
            for c in cit.valid_cited_ids
        )
        parsed = r.get("parsed") or {}
        answer_text = "" if parsed.get("abstained") else str(parsed.get("answer_text", ""))
        evidence = ctx.get("evidence_in_context")
        refusal = (
            None
            if kf.abstained or r.get("error") is not None
            else soft_abstention_kind(str(parsed.get("answer_text", "")), kf.matched_facts)
        )
        cls = assign_class(
            error=r.get("error"),
            answerable=bool(item.get("answerable", True)),
            abstained=kf.abstained,
            format_ok=kf.format_ok,
            strict_correct=kf.strict_correct,
            matched_facts=kf.matched_facts,
            citation_hits_gold=hits_gold,
            evidence_in_context=evidence if isinstance(evidence, bool) else None,
            refusal_kind=refusal,
        )
        attribution: list[dict[str, Any]] = []
        support = "n/a"
        if answer_text and r.get("error") is None and refusal is None:
            ck = (qid, answer_text + "|" + ",".join(map(str, cit.cited_ids)))
            if ck not in attribution_cache:
                attribution_cache[ck] = attribute_answer(
                    answer_text,
                    chunks,
                    cit.cited_ids,
                    gold,
                    sections,
                    key_facts=item.get("key_facts") or None,
                )
            attribution, support = attribution_cache[ck]
        out.append(
            ClassifiedAnswer(
                system=system["key"],
                qid=qid,
                repeat_idx=int(r.get("repeat_idx") or 0),
                qtype=str(item.get("type", "")),
                answerable=bool(item.get("answerable", True)),
                answer_class=cls,
                strict_correct=kf.strict_correct,
                soft_recall=kf.soft_recall,
                matched_facts=kf.matched_facts,
                total_facts=kf.total_facts,
                format_ok=kf.format_ok,
                abstained=kf.abstained,
                cited_ids=list(cit.cited_ids),
                invalid_cited_ids=list(cit.invalid_cited_ids),
                cited_sections=list(cit.cited_section_ids),
                gold_sections=gold,
                citation_hits_gold=hits_gold,
                evidence_in_context=evidence if isinstance(evidence, bool) else None,
                answer_words=word_count(answer_text),
                gold_words=word_count(str(item.get("gold_answer", ""))),
                tokens_out=int(r.get("tokens_out") or 0),
                attribution=attribution,
                support=support,
                refusal_kind=refusal,
            )
        )
    return out


# ---------------------------------------------------------------------------
#  3. E5 reliability + error taxonomy
# ---------------------------------------------------------------------------


def question_level(items: list[ClassifiedAnswer], pred) -> list[float]:
    """Average a 0/1 predicate over repeats within each question (resampling unit = question)."""
    by_q: dict[str, list[float]] = defaultdict(list)
    for i in items:
        v = pred(i)
        if v is not None:
            by_q[i.qid].append(float(v))
    return [sum(v) / len(v) for v in by_q.values()]


def e5_for_system(items: list[ClassifiedAnswer], seed: int, resamples: int) -> dict[str, Any]:
    by_type: dict[str, Any] = {}
    for qt in QTYPE_ORDER:
        sub = [i for i in items if i.qtype == qt]
        if not sub:
            continue
        vals = question_level(sub, lambda i: i.strict_correct)
        ci = bootstrap_ci(vals, n_resamples=resamples, seed=seed).to_dict()
        by_type[qt] = {
            "n_questions": len({i.qid for i in sub}),
            "strict": ci,
            "format_ok": round(sum(i.format_ok for i in sub) / len(sub), 4),
            "abstained": round(sum(i.abstained for i in sub) / len(sub), 4),
            "classes": class_distribution(sub)["counts"],
        }
    # repeat stability: identical (class, answer length) across the 3 repeats
    reps: dict[str, set[tuple[str, int]]] = defaultdict(set)
    for i in items:
        reps[i.qid].add((i.answer_class, i.answer_words))
    stable = sum(1 for v in reps.values() if len(v) == 1) / max(1, len(reps))
    return {"by_type": by_type, "repeat_stability": round(stable, 4)}


def unanswerable_behaviour(items: list[ClassifiedAnswer]) -> dict[str, Any]:
    """How each system handles the 15 unanswerable questions (45 predictions)."""
    un = [i for i in items if not i.answerable]
    n = len(un) or 1
    exact = sum(i.answer_class == "correct_abstention" for i in un)
    noncontract = sum(i.answer_class == "noncontract_abstention" for i in un)
    return {
        "n": len(un),
        "exact_not_found": round(exact / n, 4),
        "noncontract_refusal": round(noncontract / n, 4),
        "semantic_refusal": round((exact + noncontract) / n, 4),
        "answered_or_broken": round(1 - (exact + noncontract) / n, 4),
    }


def taxonomy_for_system(
    system_key: str, rows: list[dict[str, Any]], eval_by_qid, contexts, faith_by_key
) -> dict[str, Any]:
    anns = []
    for r in rows:
        item = eval_by_qid[r["qid"]]
        ctx = contexts.get(r["qid"], {})
        enriched = {
            **r,
            "top_k": TOP_K_CONTEXT,
            "context_chunks": list(ctx.get("chunks") or [])[:TOP_K_CONTEXT],
        }
        faith = faith_by_key.get((r["qid"], int(r.get("repeat_idx") or 0)))
        anns.append(classify_errors(enriched, item, faith))
    tax = compute_error_taxonomy(anns)
    tax.pop("by_model", None)
    return tax


# ---------------------------------------------------------------------------
#  4. Optional NLI faithfulness (writes report.py-compatible sidecars)
# ---------------------------------------------------------------------------


def run_faithfulness(
    system: dict[str, Any], rows: list[dict[str, Any]], contexts, threshold: float
) -> dict[str, Any] | None:
    from regqa.evaluation import faithfulness as F
    from regqa.evaluation.faithfulness import evaluate_faithfulness_batch

    # Resume: reuse a sidecar computed with the same NLI model + premise mode.
    done = load_faithfulness(system)
    if (
        done
        and done.get("nli_model") == F.NLI_MODEL_LABEL
        and done.get("premise_mode", "passage") == F.PREMISE_MODE
        and len(done["per_prediction"]) == len(rows)
    ):
        print("      (sidecar up to date, reused)", flush=True)
        return done
    result = evaluate_faithfulness_batch(
        rows,
        threshold=threshold,
        use_model=True,
        contexts_by_qid=contexts,
        top_k_context=TOP_K_CONTEXT,
    )
    sidecar = PROJECT_ROOT / system["dir"] / "faithfulness_results.json"
    sidecar.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return result


def load_faithfulness(system: dict[str, Any]) -> dict[str, Any] | None:
    sidecar = PROJECT_ROOT / system["dir"] / "faithfulness_results.json"
    if not sidecar.is_file():
        return None
    data = json.loads(sidecar.read_text(encoding="utf-8"))
    return data if data.get("model_loaded", True) and data.get("per_prediction") else None


def faith_summary(faith, items, faith_by_key) -> dict[str, Any] | None:
    """Answered-only NLI metrics (NOT_FOUND / empty answers have no claims and are
    "trivially faithful", which would inflate abstaining systems), split by answer
    group so faithfulness is not confused with correctness."""
    if not faith:
        return None

    def agg(sel):
        fs = [
            f
            for i in items
            if sel(i) and (f := faith_by_key.get((i.qid, i.repeat_idx))) and f["num_claims"] > 0
        ]
        if not fs:
            return None
        return {
            "n": len(fs),
            "faithfulness": round(sum(f["faithfulness_score"] for f in fs) / len(fs), 4),
            "hallucination_rate": round(sum(f["hallucination_flag"] for f in fs) / len(fs), 4),
            "claims": sum(f["num_claims"] for f in fs),
        }

    answered = agg(lambda i: True)
    return {
        "nli_model": faith.get("nli_model"),
        "premise_mode": faith.get("premise_mode", "passage"),
        "n": faith["num_predictions"],
        "n_answered": answered["n"] if answered else 0,
        "mean_faithfulness": answered["faithfulness"] if answered else None,
        "hallucination_rate": answered["hallucination_rate"] if answered else None,
        "mean_faithfulness_incl_abstain": round(faith["mean_faithfulness"], 4),
        "by_group": {
            "correct": agg(
                lambda i: i.answer_class in ("correct_grounded", "correct_weak_citation")
            ),
            "partial": agg(lambda i: i.answer_class == "partial"),
            "wrong": agg(lambda i: i.answer_class in ("incorrect", "false_answer")),
        },
    }


def load_judge() -> dict[str, Any] | None:
    path = OUT_DIR / "judge_ratings.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else None


# ---------------------------------------------------------------------------
#  Main
# ---------------------------------------------------------------------------


def main() -> None:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument(
        "--faithfulness", action="store_true", help="run NLI faithfulness (needs HF model)"
    )
    ap.add_argument("--threshold", type=float, default=0.5)
    ap.add_argument("--resamples", type=int, default=2000)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--skip-frontend", action="store_true")
    args = ap.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    eval_rows = load_jsonl(EVAL_SET)
    eval_by_qid = {r["id"]: r for r in eval_rows if r["split"] == "test"}
    test_ids = set(eval_by_qid)
    contexts = {r["qid"]: r for r in load_jsonl(CONTEXTS)}
    sections = load_section_lines()

    audits, systems_out, all_items = [], [], []
    per_type_rows = []
    for sysdef in SYSTEMS:
        pred_path = PROJECT_ROOT / sysdef["dir"] / "predictions.jsonl"
        rows = [r for r in load_jsonl(pred_path) if r["qid"] in test_ids]
        audits.append(audit_processing(sysdef, load_jsonl(pred_path), test_ids))

        faith = None
        if args.faithfulness:
            print(f"[NLI] {sysdef['key']} ({len(rows)} predictions)...", flush=True)
            faith = run_faithfulness(sysdef, rows, contexts, args.threshold)
        else:
            faith = load_faithfulness(sysdef)
        faith_by_key: dict[tuple[str, int], dict[str, Any]] = {}
        if faith:
            # per_prediction rows are in input order -> align with repeat_idx
            for r, f in zip(rows, faith["per_prediction"], strict=False):
                faith_by_key[(r["qid"], int(r.get("repeat_idx") or 0))] = f

        items = classify_system(sysdef, rows, eval_by_qid, contexts, sections)
        all_items.extend(items)
        e5 = e5_for_system(items, args.seed, args.resamples)
        tax = taxonomy_for_system(sysdef["key"], rows, eval_by_qid, contexts, faith_by_key)
        strict_ci = bootstrap_ci(
            question_level(items, lambda i: i.strict_correct),
            n_resamples=args.resamples,
            seed=args.seed,
        ).to_dict()
        support = Counter(i.support for i in items if i.support != "n/a")
        n_sup = sum(support.values()) or 1
        lat = sorted(float(r.get("latency_s") or 0) for r in rows if r.get("latency_s"))
        systems_out.append(
            {
                **{
                    k: sysdef[k]
                    for k in ("key", "size", "active", "precision", "provider", "hw", "exps")
                },
                "model_id": rows[0]["model"] if rows else sysdef["key"],
                "n_predictions": len(items),
                "strict_ci": strict_ci,
                "soft_recall": round(
                    sum(i.soft_recall for i in items if i.soft_recall is not None)
                    / max(1, sum(1 for i in items if i.soft_recall is not None)),
                    4,
                ),
                "format_ok": round(sum(i.format_ok for i in items) / len(items), 4),
                "citation_hits_gold_rate": round(
                    sum(i.citation_hits_gold for i in items if i.answerable and not i.abstained)
                    / max(1, sum(1 for i in items if i.answerable and not i.abstained)),
                    4,
                ),
                "classes": class_distribution(items),
                "lexical_support": {k: round(v / n_sup, 4) for k, v in support.items()},
                "efficiency": efficiency_summary(items),
                "unanswerable_behaviour": unanswerable_behaviour(items),
                "latency_p50_s": lat[len(lat) // 2] if lat else None,
                "e5": e5,
                "error_taxonomy": tax,
                "faithfulness": faith_summary(faith, items, faith_by_key),
            }
        )
        for qt, row in e5["by_type"].items():
            per_type_rows.append(
                {
                    "system": sysdef["key"],
                    "type": qt,
                    "n_questions": row["n_questions"],
                    "strict": row["strict"]["mean"],
                    "ci_low": row["strict"]["ci_low"],
                    "ci_high": row["strict"]["ci_high"],
                    "format_ok": row["format_ok"],
                    "abstained": row["abstained"],
                }
            )
        print(
            f"{sysdef['key']:18s} strict={ci_str(strict_ci):28s} classes={dict(Counter(i.answer_class for i in items))}"
        )

    judge = load_judge()
    if judge:
        for so in systems_out:
            so["judge"] = judge.get("per_system", {}).get(so["key"])

    # ---- per-question matrix (majority class over repeats) for the dashboard
    by_sys_q: dict[tuple[str, str], list[ClassifiedAnswer]] = defaultdict(list)
    for i in all_items:
        by_sys_q[(i.system, i.qid)].append(i)

    def majority(lst: list[ClassifiedAnswer]) -> ClassifiedAnswer:
        c = Counter(x.answer_class for x in lst).most_common(1)[0][0]
        return next(x for x in sorted(lst, key=lambda x: x.repeat_idx) if x.answer_class == c)

    questions_out = []
    for qid in sorted(test_ids, key=lambda q: (q.split("_")[1], int(q.split("_")[-1]))):
        item = eval_by_qid[qid]
        per_sys = {}
        for s in SYSTEMS:
            rep = majority(by_sys_q[(s["key"], qid)])
            per_sys[s["key"]] = {
                "c": ANSWER_CLASSES[rep.answer_class]["code"],
                "w": rep.answer_words,
                "sr": rep.soft_recall,
                "cit": rep.cited_ids,
                "sup": rep.support,
            }
        questions_out.append(
            {
                "qid": qid,
                "type": item["type"],
                "answerable": item["answerable"],
                "question": item["question"],
                "gold": item["gold_answer"],
                "goldSections": sorted(
                    {str(s["section_id"]) for s in item.get("gold_spans") or []}
                ),
                "evidence": contexts.get(qid, {}).get("evidence_in_context"),
                "systems": per_sys,
            }
        )

    # ---- write per-prediction + CSV
    import gzip

    with gzip.open(OUT_DIR / "per_prediction.jsonl.gz", "wt", encoding="utf-8") as f:
        for i in all_items:
            row = i.to_dict()
            if i.repeat_idx != 0:
                row["attribution"] = "same_as_repeat_0" if row["attribution"] else []
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    with (OUT_DIR / "e5_by_type.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(per_type_rows[0]))
        w.writeheader()
        w.writerows(per_type_rows)

    overall_classes = class_distribution(all_items)
    from regqa.evaluation.validate_eval import split_sha256, validate_eval

    locked_path = EVAL_SET.with_suffix(".test.sha256")
    computed = split_sha256([q for q in validate_eval(EVAL_SET) if q.split == "test"])
    locked = locked_path.read_text(encoding="utf-8").strip() if locked_path.is_file() else ""
    hashes_by_qid: dict[str, set[str]] = defaultdict(set)
    for a in audits:
        for q, h in a["prompt_hash_by_qid"].items():
            hashes_by_qid[q].add(h)
    prompt_consistency = {
        "qids_total": len(hashes_by_qid),
        "qids_identical": sum(1 for v in hashes_by_qid.values() if len(v) == 1),
    }
    for a in audits:
        a.pop("prompt_hash_by_qid", None)
    (OUT_DIR / "processing_audit.json").write_text(
        json.dumps(audits, indent=2) + "\n", encoding="utf-8"
    )

    summary = {
        "generated_utc": datetime.now(UTC).isoformat(timespec="seconds"),
        "git_commit": git_commit(),
        "split": "test",
        "n_questions": len(test_ids),
        "n_systems": len(SYSTEMS),
        "n_predictions": len(all_items),
        "eval_set_sha256": sha256(EVAL_SET),
        "contexts_sha256": sha256(CONTEXTS),
        "type_counts": dict(Counter(r["type"] for r in eval_by_qid.values())),
        "class_definitions": ANSWER_CLASSES,
        "class_order": CLASS_ORDER,
        "error_categories": ERROR_CATEGORIES,
        "overall_classes": overall_classes,
        "test_lock": {"computed": computed, "locked": locked, "match": computed == locked},
        "prompt_consistency": prompt_consistency,
        "processing_audit_ok": all(
            a["rows"] == a["expected_rows"]
            and not a["missing_qids"]
            and a["parser_mismatches"] == 0
            and a["duplicate_keys"] == 0
            for a in audits
        ),
        "systems": systems_out,
        "faithfulness_status": (
            "done"
            if all(s["faithfulness"] for s in systems_out)
            else "partial"
            if any(s["faithfulness"] for s in systems_out)
            else "pending"
        ),
        "judge_status": "done" if judge else "pending",
        "judge": {k: v for k, v in (judge or {}).items() if k not in ("ratings", "errors")} or None,
    }
    (OUT_DIR / "summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (OUT_DIR / "report.md").write_text(render_report(summary, audits), encoding="utf-8")

    if not args.skip_frontend:
        FRONTEND_DATA.mkdir(parents=True, exist_ok=True)
        bundle = {
            "generated": summary["generated_utc"],
            "commit": summary["git_commit"],
            "nQuestions": summary["n_questions"],
            "nPredictions": summary["n_predictions"],
            "typeCounts": summary["type_counts"],
            "classes": {c: {k: v for k, v in ANSWER_CLASSES[c].items()} for c in CLASS_ORDER},
            "classOrder": CLASS_ORDER,
            "auditOk": summary["processing_audit_ok"],
            "faithfulnessStatus": summary["faithfulness_status"],
            "judgeStatus": summary["judge_status"],
            "judgeModel": (summary["judge"] or {}).get("judge_model"),
            "judgeByClass": (summary["judge"] or {}).get("rating_by_answer_class"),
            "systems": [
                {
                    "key": s["key"],
                    "modelId": s["model_id"],
                    "size": s["size"],
                    "active": s["active"],
                    "precision": s["precision"],
                    "provider": s["provider"],
                    "hw": s["hw"],
                    "exps": s["exps"],
                    "strict": s["strict_ci"],
                    "softRecall": s["soft_recall"],
                    "formatOk": s["format_ok"],
                    "citeGold": s["citation_hits_gold_rate"],
                    "classes": s["classes"]["counts"],
                    "support": s["lexical_support"],
                    "eff": s["efficiency"],
                    "unans": s["unanswerable_behaviour"],
                    "latencyP50": s["latency_p50_s"],
                    "stability": s["e5"]["repeat_stability"],
                    "byType": {
                        qt: {
                            "est": v["strict"]["mean"],
                            "lo": v["strict"]["ci_low"],
                            "hi": v["strict"]["ci_high"],
                            "n": v["n_questions"],
                        }
                        for qt, v in s["e5"]["by_type"].items()
                    },
                    "errors": s["error_taxonomy"]["category_counts"],
                    "faith": s["faithfulness"],
                    "judge": s.get("judge"),
                }
                for s in systems_out
            ],
            "questions": questions_out,
        }
        (FRONTEND_DATA / "week4Results.json").write_text(
            json.dumps(bundle, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )
        export_frontend_locator(FRONTEND_DATA / "sourceLocator.json", sections)
    print(f"Wrote {OUT_DIR} ({len(all_items)} predictions classified)")


# ---------------------------------------------------------------------------
#  Markdown report
# ---------------------------------------------------------------------------


def render_report(summary: dict[str, Any], audits: list[dict[str, Any]]) -> str:
    L: list[str] = []
    add = L.append
    add("# Laporan Evaluasi Week 4 — Member D (Test Split 110 Soal)\n")
    add(f"- **Dibuat (UTC):** {summary['generated_utc']} · **commit:** `{summary['git_commit']}`")
    add(
        f"- **Eval set SHA-256:** `{summary['eval_set_sha256'][:16]}…` · **contexts (full) SHA-256:** `{summary['contexts_sha256'][:16]}…`"
    )
    add(
        f"- **Cakupan:** {summary['n_questions']} soal × 3 ulangan × {summary['n_systems']} sistem = **{summary['n_predictions']} prediksi**"
    )
    add(
        f"- **NLI faithfulness:** `{summary['faithfulness_status']}` · **LLM judge:** `{summary['judge_status']}`\n"
    )

    add("## 1. Audit Processing Entry (raw_output → parser → field `parsed`)\n")
    lock = summary["test_lock"]
    add(
        f"- **Kunci test split:** SHA-256 hitung ulang `{lock['computed'][:16]}…` vs file `eval_set.test.sha256` `{lock['locked'][:16]}…` → **{'COCOK' if lock['match'] else 'TIDAK COCOK'}**"
    )
    pc = summary["prompt_consistency"]
    add(
        f"- **Prompt identik lintas 14 sistem:** {pc['qids_identical']}/{pc['qids_total']} soal memakai `prompt_hash` yang sama di semua sistem (konteks top-4 & template sama; hanya chat-template model yang berbeda).\n"
    )
    add(
        "| Sistem | Baris | Soal | Error layanan | Parser mismatch | Duplikat (qid, repeat) | Format OK | NOT_FOUND |"
    )
    add("|---|---:|---:|---:|---:|---:|---:|---:|")
    for a in audits:
        add(
            f"| `{a['system']}` | {a['rows']}/{a['expected_rows']} | {a['questions_covered']}/110 | {a['service_errors']} | {a['parser_mismatches']} | {a['duplicate_keys']} | {a['format_ok_rows']} | {a['abstained_rows']} |"
        )
    add(
        f"\nStatus audit: **{'LULUS' if summary['processing_audit_ok'] else 'ADA MASALAH'}** — setiap `raw_output` di-parse ulang dengan `generation/parser.py` lalu dibandingkan field per field (`answer_text`, `cited_ids`, `abstained`, `format_ok`) dengan field `parsed` yang tersimpan.\n"
    )

    add("## 2. Ringkasan Per Sistem (strict key-fact correctness, CI 95% bootstrap per soal)\n")
    add(
        "| Sistem | Eksperimen | Param (total/aktif) | Presisi | Strict correct | Soft recall | Format OK | Sitasi kena gold | Stabilitas ulangan |"
    )
    add("|---|---|---|---|---|---:|---:|---:|---:|")
    for s in summary["systems"]:
        add(
            f"| `{s['key']}` | {', '.join(s['exps'])} | {s['size']}B / {s['active']}B | {s['precision']} | {ci_str(s['strict_ci'])} | {pct(s['soft_recall'])} | {pct(s['format_ok'])} | {pct(s['citation_hits_gold_rate'])} | {pct(s['e5']['repeat_stability'])} |"
        )

    add("\n## 3. Klasifikasi Kelas Jawaban (K1–K11, saling lepas; % dari 330 prediksi)\n")
    order = summary["class_order"]
    defs = summary["class_definitions"]
    add(
        "| Sistem | " + " | ".join(f"{defs[c]['code']} {defs[c]['label_id']}" for c in order) + " |"
    )
    add("|---|" + "---:|" * len(order))
    for s in summary["systems"]:
        sh = s["classes"]["shares"]
        add(f"| `{s['key']}` | " + " | ".join(pct(sh[c]) for c in order) + " |")
    add("\nDefinisi kelas:\n")
    for c in order:
        add(f"- **{defs[c]['code']} {defs[c]['label_id']}** (`{c}`) — {defs[c]['desc_id']}")

    add("\n## 4. E5 — Strict Correctness per Tipe Soal\n")
    types = [t for t in QTYPE_ORDER if t in summary["type_counts"]]
    add(
        "| Sistem | "
        + " | ".join(f"{QTYPE_ID[t]} (n={summary['type_counts'][t]})" for t in types)
        + " |"
    )
    add("|---|" + "---:|" * len(types))
    for s in summary["systems"]:
        bt = s["e5"]["by_type"]
        add(
            f"| `{s['key']}` | "
            + " | ".join(pct(bt[t]["strict"]["mean"], 0) if t in bt else "n/a" for t in types)
            + " |"
        )

    add("\n## 5. Error Taxonomy (jumlah prediksi bertag; satu prediksi bisa >1 tag)\n")
    cats = [c for c in summary["error_categories"] if c != "contradiction"]
    add("| Sistem | " + " | ".join(cats) + " | Ada error |")
    add("|---|" + "---:|" * (len(cats) + 1))
    for s in summary["systems"]:
        t = s["error_taxonomy"]
        add(
            f"| `{s['key']}` | "
            + " | ".join(str(t["category_counts"].get(c, 0)) for c in cats)
            + f" | {pct(t['error_rate'])} |"
        )
    add(
        "\n`hallucination` hanya terisi setelah NLI faithfulness dijalankan; `contradiction` tetap manual (tidak dideteksi otomatis, spec §11.1).\n"
    )

    add("## 6. Efisiensi Jawaban & Dukungan Sumber\n")
    add(
        "| Sistem | Median kata | Median kata (benar) | Rasio panjang vs gold | Fakta kunci / 100 kata | Benar & ringkas | Dukungan leksikal: pasal gold | pasal lain | tidak ada |"
    )
    add("|---|---:|---:|---:|---:|---:|---:|---:|---:|")
    for s in summary["systems"]:
        e = s["efficiency"]
        sup = s["lexical_support"]

        def num(v: Any, suffix: str = "") -> str:
            return "–" if v is None else f"{v:g}{suffix}"

        add(
            f"| `{s['key']}` | {num(e['median_words'])} | {num(e['median_words_correct'])} | {num(e['median_verbosity_ratio'], '×')} | {num(e['keyfacts_per_100_words'])} | {pct(e['efficient_correct_rate'])} | {pct(sup.get('gold', 0.0))} | {pct(sup.get('other_section', 0.0))} | {pct(sup.get('none', 0.0))} |"
        )
    add(
        "\n*Benar & ringkas* = strict correct (termasuk NOT_FOUND yang tepat) dan panjang ≤ min(80, maks(25, 2× panjang gold)) kata. Dukungan leksikal = kalimat bukti terbaik untuk tiap klaim jawaban berada di pasal gold / pasal lain / tidak ditemukan di passage yang disitasi.\n"
    )

    add("## 6b. Perilaku pada 15 Soal Tak Terjawab (45 prediksi per sistem)\n")
    add(
        "| Sistem | NOT_FOUND tepat (kontrak) | Menolak tapi format dilanggar | Total menolak secara isi | Menjawab / rusak |"
    )
    add("|---|---:|---:|---:|---:|")
    for s in summary["systems"]:
        u = s["unanswerable_behaviour"]
        add(
            f"| `{s['key']}` | {pct(u['exact_not_found'])} | {pct(u['noncontract_refusal'])} | {pct(u['semantic_refusal'])} | {pct(u['answered_or_broken'])} |"
        )
    add(
        "\nTemuan: Qwen3-1.7B (semua presisi) tidak pernah menulis `NOT_FOUND` persis — ia menulis `NOT_FOUND` lalu menambahkan `Sources: [n]`, sehingga parser mencatat `abstained = false`. Menurut kontrak §8 jawaban ini tetap salah, tetapi secara isi model sebenarnya menolak; jadi angka *abstention recall 0%* untuk 1.7B pada laporan Member B adalah **pelanggaran format**, bukan halusinasi.\n"
    )
    if summary["faithfulness_status"] != "pending":
        f0 = next((s["faithfulness"] for s in summary["systems"] if s["faithfulness"]), {})
        add("## 7. NLI Faithfulness\n")
        add(
            f"Model NLI `{f0.get('nli_model')}`, premis `{f0.get('premise_mode')}` (jendela 1–3 kalimat passage, 6 kandidat teratas per klaim, P(entailment) ≥ 0,5). "
            "Hanya jawaban yang memuat klaim (bukan NOT_FOUND/kosong) yang dihitung; *hallucination rate* = proporsi jawaban dengan ≥1 klaim yang tidak di-entail. "
            "Faithfulness ≠ benar: jawaban salah bisa setia pada konteks (mengutip pasal yang salah), maka dirinci per kelompok kelas.\n"
        )
        add(
            "| Sistem | n dijawab | Faithfulness | Halusinasi (≥1 klaim) | Faithful · benar (K1–K2) | · sebagian (K4) | · salah (K8–K9) |"
        )
        add("|---|---:|---:|---:|---:|---:|---:|")
        for s in summary["systems"]:
            f = s["faithfulness"]
            if f:
                g = f.get("by_group") or {}

                def cell(k: str, g=g) -> str:
                    return pct(g[k]["faithfulness"]) + f" (n={g[k]['n']})" if g.get(k) else "–"

                add(
                    f"| `{s['key']}` | {f['n_answered']} | {pct(f['mean_faithfulness'])} | {pct(f['hallucination_rate'])} | {cell('correct')} | {cell('partial')} | {cell('wrong')} |"
                )
        add("")
    else:
        add("## 7. NLI Faithfulness & LLM Judge\n")
        add(
            "Belum dijalankan di workspace ini (model `cross-encoder/nli-deberta-v3-base` dan API Gemini butuh akses jaringan ke huggingface.co / generativelanguage.googleapis.com). Jalankan `python scripts/evaluate_week4_test.py --faithfulness` dan `python scripts/run_judge_week4.py` (lihat docs/MEMBER_D_WEEK4_REPORT.md §9); tabel ini dan dashboard terisi otomatis.\n"
        )
    if summary["judge_status"] == "done":
        jm = summary["judge"] or {}
        add("## 8. LLM Judge — divalidasi terhadap strict key-fact\n")
        mc = jm.get("rating_method_counts") or {}
        add(
            f"Judge: `{jm.get('judge_model')}` · rubrik 0/1/2 (`BATCH_JUDGE_SYSTEM_PROMPT`) · "
            f"{jm.get('n_items_rated')} jawaban unik dinilai ({mc.get('llm', 0)} oleh LLM, "
            f"{mc.get('rule', 0)} jawaban trivial NOT_FOUND/kosong oleh aturan) lalu dipetakan ke "
            f"{jm.get('n_predictions')} prediksi. Judge bukan model yang diuji.\n"
        )
        add("| Sistem | n | Rata-rata (0-2) | Rating 2 | Setuju dgn strict | Kappa |")
        add("|---|---:|---:|---:|---:|---:|")
        for s in summary["systems"]:
            j = s.get("judge")
            if j:
                add(
                    f"| `{s['key']}` | {j['n_rated']} | {j['mean_rating']:.2f} | {pct(j['full_correct_rate'])} | {pct(j['agreement_with_strict'])} | {j['kappa_with_strict']} |"
                )
        add("")
        by_cls = jm.get("rating_by_answer_class") or {}
        if by_cls:
            add("### Rating judge per kelas jawaban (K1–K11)\n")
            add("| Kelas | n | Rating 0 | Rating 1 | Rating 2 |")
            add("|---|---:|---:|---:|---:|")
            for c in CLASS_ORDER:
                d = by_cls.get(c)
                if not d:
                    continue
                n = sum(d.values())
                add(
                    f"| {ANSWER_CLASSES[c]['code']} {ANSWER_CLASSES[c]['label_id']} | {n} | "
                    + " | ".join(pct(d.get(k, 0) / n) for k in ("0", "1", "2"))
                    + " |"
                )
            add("")
    return "\n".join(L) + "\n"


if __name__ == "__main__":
    main()
