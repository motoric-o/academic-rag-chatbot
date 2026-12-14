"""Unit tests for Week 3 real replay wiring and hosted adapter header sync.

Owner: Member C (Francisco Valentino; see docs/project_spec.md §12.1).
"""

from __future__ import annotations

import json
import tempfile
from pathlib import Path

from regqa.api.replay import ReplayService


def test_replay_service_real_predictions_priority_and_citations() -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        base = Path(tmpdir)
        corpus_path = base / "corpus.json"
        eval_path = base / "eval_set.jsonl"
        contexts_path = base / "contexts.jsonl"
        runs_dir = base / "runs"

        corpus_path.write_text(
            json.dumps({
                "sections": [
                    {
                        "section_id": "8.1",
                        "title": "Requirements for taking Practical Work",
                        "text": "Complete at least 60 credit units and GPA >= 2.0.",
                    }
                ]
            }),
            encoding="utf-8",
        )
        eval_path.write_text(
            json.dumps({
                "id": "dev_c_01",
                "question": "How many minimum SKS and GPA to take Practical Work?",
                "type": "numeric",
                "answerable": True,
                "gold_answer": "60 SKS and GPA 2.0",
                "key_facts": [["60"], ["2.0"]],
                "gold_spans": [{"section_id": "8.1"}],
                "split": "dev",
                "annotator": "C",
            }) + "\n",
            encoding="utf-8",
        )
        contexts_path.write_text(
            json.dumps({
                "qid": "dev_c_01",
                "chunks": [
                    {
                        "chunk_id": "8.1__0",
                        "section_ids": ["8.1"],
                        "text": "[Chapter 8 > Article 8.1]\nComplete at least 60 credit units and GPA >= 2.0.",
                    }
                ],
            }) + "\n",
            encoding="utf-8",
        )

        # Write both closed-book and retrieved predictions; retrieved must win
        cb_dir = runs_dir / "local" / "e0_closed_book" / "qwen3-8b-4bit" / "run1"
        cb_dir.mkdir(parents=True)
        (cb_dir / "predictions.jsonl").write_text(
            json.dumps({
                "qid": "dev_c_01",
                "model": "qwen3-8b-4bit",
                "precision": "4bit",
                "repeat_idx": 0,
                "raw_output": "Closed-book guess",
                "parsed": {"answer_text": "Closed-book guess", "cited_ids": [], "abstained": False, "format_ok": False},
                "tokens_in": 40,
                "tokens_out": 5,
                "latency_s": 0.5,
            }) + "\n",
            encoding="utf-8",
        )

        rag_dir = runs_dir / "local" / "e4_retrieved_dev" / "qwen3-8b-4bit" / "run2"
        rag_dir.mkdir(parents=True)
        (rag_dir / "predictions.jsonl").write_text(
            json.dumps({
                "qid": "dev_c_01",
                "model": "qwen3-8b-4bit",
                "precision": "4bit",
                "repeat_idx": 0,
                "raw_output": "Minimum 60 credit units and GPA >= 2.0.\nSources: [1]",
                "parsed": {
                    "answer_text": "Minimum 60 credit units and GPA >= 2.0.",
                    "cited_ids": [1],
                    "abstained": False,
                    "format_ok": True,
                },
                "tokens_in": 852,
                "tokens_out": 15,
                "latency_s": 1.25,
                "peak_vram_mb": 6100.0,
            }) + "\n",
            encoding="utf-8",
        )

        svc = ReplayService(
            runs_dir=runs_dir,
            eval_path=eval_path,
            contexts_path=contexts_path,
            corpus_path=corpus_path,
        )

        # Lookup using base model id ("qwen3-8b") should resolve to "qwen3-8b-4bit"
        res = svc.replay_query(
            question="How many minimum SKS and GPA to take Practical Work?",
            model_id="qwen3-8b",
            precision="4-bit",
        )
        assert res.answer_text == "Minimum 60 credit units and GPA >= 2.0."
        assert res.tokens_in == 852
        assert res.peak_vram_mb == 6100.0
        assert len(res.cited_sources) == 1
        assert res.cited_sources[0].section_id == "8.1"
        assert "Requirements for taking Practical Work" in res.cited_sources[0].article

        # Real numbered section lookup
        sec = svc.get_section("8.1")
        assert sec is not None
        assert sec["section_id"] == "8.1"
