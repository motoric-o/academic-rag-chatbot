"""Tests for Member D Week 3 evaluation runner and 28 test_d_* eval questions."""

from __future__ import annotations

import json
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.evaluate_week3_dev import (  # noqa: E402
    build_markdown_report,
    discover_dev_runs,
    load_contexts_with_alias,
)


def test_member_d_test_questions_count_and_answerable():
    """All 28 test_d_* questions are present, answerable, and reference real sections."""
    eval_path = PROJECT_ROOT / "data" / "eval" / "eval_set.jsonl"
    corpus_path = PROJECT_ROOT / "data" / "source_en" / "corpus.json"
    rows = [json.loads(line) for line in eval_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    section_ids = {s["section_id"] for s in json.loads(corpus_path.read_text(encoding="utf-8"))["sections"]}

    d_rows = [r for r in rows if r["id"].startswith("test_d_")]
    assert len(d_rows) == 28
    assert all(r["split"] == "test" and r["annotator"] == "D" for r in d_rows)
    assert all(r["answerable"] is True for r in d_rows)
    assert all(r["gold_answer"].strip() and r["gold_answer"] != "NOT_FOUND" for r in d_rows)
    for row in d_rows:
        assert row["gold_spans"], f"{row['id']} missing gold_spans"
        for span in row["gold_spans"]:
            assert span["section_id"] in section_ids


def test_load_contexts_with_alias_maps_draft_b():
    """Context loader aliases legacy draft_b_XX IDs to canonical dev_b_XX IDs."""
    cache_path = PROJECT_ROOT / "data" / "cache" / "contexts.jsonl"
    contexts = load_contexts_with_alias(cache_path)
    assert "dev_b_01" in contexts
    assert "dev_b_10" in contexts
    assert "dev_d_01" in contexts


def test_discover_dev_runs_and_report_render():
    """Week 3 dev discovery includes local E0/E4 runs (and hosted E3 when present)."""
    runs = discover_dev_runs()
    experiments = {exp for exp, _, _, _ in runs}
    assert "e0_closed_book" in experiments
    assert "e4_oracle_dev" in experiments
    assert "e4_retrieved_dev" in experiments
    if (PROJECT_ROOT / "runs" / "hosted" / "e3_hosted_dev").is_dir():
        assert "e3_hosted_dev" in experiments

    summary_path = PROJECT_ROOT / "results" / "dev_week3_eval_d" / "summary.json"
    summary = json.loads(summary_path.read_text(encoding="utf-8"))
    md = build_markdown_report(summary["runs"])
    assert "Week 3 Dev-Split Evaluation & Error Taxonomy Report" in md
    assert "qwen3-8b-4bit" in md
