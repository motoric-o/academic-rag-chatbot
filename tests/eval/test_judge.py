"""Tests for the LLM judge and human-rating helpers (Member D).

Tests the judge prompt builder, response parser, Cohen's kappa,
and rating sheet I/O — all without an actual LLM call.
"""

import csv
import tempfile
from pathlib import Path

import pytest

from regqa.evaluation.judge import (
    HumanRating,
    build_judge_prompt,
    build_stratified_rating_sheets,
    cohens_kappa,
    compute_agreement,
    create_rating_sheet_template,
    evaluate_judge_vs_human,
    extract_prediction_answer,
    load_human_ratings,
    parse_judge_response,
    run_llm_judge_batch,
)


class TestBuildJudgePrompt:
    """Test judge prompt construction."""

    def test_returns_system_and_user_messages(self):
        msgs = build_judge_prompt("Q?", "Gold A.", "Model A.")
        assert len(msgs) == 2
        assert msgs[0]["role"] == "system"
        assert msgs[1]["role"] == "user"

    def test_user_message_contains_question_and_answers(self):
        msgs = build_judge_prompt("What is X?", "X is 42.", "X is 43.")
        user_content = msgs[1]["content"]
        assert "What is X?" in user_content
        assert "X is 42." in user_content
        assert "X is 43." in user_content


class TestParseJudgeResponse:
    """Test parsing of judge LLM output."""

    def test_valid_json(self):
        raw = '{"rating": 2, "rationale": "Fully correct."}'
        result = parse_judge_response(raw)
        assert result["rating"] == 2
        assert result["rationale"] == "Fully correct."

    def test_markdown_code_block(self):
        raw = '```json\n{"rating": 1, "rationale": "Partial."}\n```'
        result = parse_judge_response(raw)
        assert result["rating"] == 1

    def test_invalid_rating_raises(self):
        raw = '{"rating": 5, "rationale": "Bad."}'
        with pytest.raises(ValueError):
            parse_judge_response(raw)

    def test_invalid_json_raises(self):
        with pytest.raises(ValueError):
            parse_judge_response("not json")


class TestCohensKappa:
    """Test Cohen's kappa computation."""

    def test_perfect_agreement(self):
        a = [0, 1, 2, 0, 1]
        b = [0, 1, 2, 0, 1]
        assert cohens_kappa(a, b) == 1.0

    def test_complete_disagreement_is_low(self):
        a = [0, 0, 2, 2]
        b = [2, 2, 0, 0]
        kappa = cohens_kappa(a, b)
        assert kappa < 0.0  # worse than chance (systematic disagreement)

    def test_partial_agreement(self):
        a = [0, 1, 2, 0, 1, 2]
        b = [0, 1, 1, 0, 2, 2]
        kappa = cohens_kappa(a, b)
        assert 0.0 < kappa < 1.0

    def test_different_lengths_raises(self):
        with pytest.raises(ValueError):
            cohens_kappa([1, 2], [1])

    def test_empty_raises(self):
        with pytest.raises(ValueError):
            cohens_kappa([], [])


class TestRatingSheetIO:
    """Test human rating sheet template creation and loading."""

    def test_create_and_load_template(self):
        predictions = [
            {"qid": "q1", "model": "qwen3-4b", "precision": "4-bit", "answer_text": "Answer 1."},
            {"qid": "q2", "model": "qwen3-8b", "precision": "8-bit", "answer_text": "Answer 2."},
        ]
        with tempfile.TemporaryDirectory() as tmpdir:
            path = Path(tmpdir) / "ratings.csv"
            create_rating_sheet_template(path, predictions)

            # Verify file exists and has correct structure
            assert path.exists()
            with open(path, encoding="utf-8") as f:
                reader = csv.DictReader(f)
                rows = list(reader)
            assert len(rows) == 2
            assert rows[0]["qid"] == "q1"
            assert rows[0]["answer"] == "Answer 1."
            assert rows[0]["rating"] == ""  # empty, to be filled by human

    def test_load_filled_ratings(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            path = Path(tmpdir) / "filled.csv"
            with open(path, "w", newline="", encoding="utf-8") as f:
                writer = csv.DictWriter(
                    f,
                    fieldnames=["qid", "model", "precision", "answer", "rating", "rater", "notes"],
                )
                writer.writeheader()
                writer.writerow(
                    {
                        "qid": "q1",
                        "model": "m1",
                        "precision": "4-bit",
                        "answer": "A",
                        "rating": "2",
                        "rater": "D",
                        "notes": "",
                    }
                )
                writer.writerow(
                    {
                        "qid": "q2",
                        "model": "m1",
                        "precision": "4-bit",
                        "answer": "B",
                        "rating": "",
                        "rater": "",
                        "notes": "",
                    }
                )

            ratings = load_human_ratings(path)
            assert len(ratings) == 1  # only q1 has a rating
            assert ratings[0].rating == 2


class TestComputeAgreement:
    """Test inter-rater agreement computation."""

    def test_agreement_between_two_raters(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            # Rater A
            path_a = Path(tmpdir) / "rater_a.csv"
            with open(path_a, "w", newline="", encoding="utf-8") as f:
                w = csv.DictWriter(
                    f,
                    fieldnames=["qid", "model", "precision", "answer", "rating", "rater", "notes"],
                )
                w.writeheader()
                w.writerow(
                    {
                        "qid": "q1",
                        "model": "m1",
                        "precision": "4-bit",
                        "answer": "A",
                        "rating": "2",
                        "rater": "A",
                        "notes": "",
                    }
                )
                w.writerow(
                    {
                        "qid": "q2",
                        "model": "m1",
                        "precision": "4-bit",
                        "answer": "B",
                        "rating": "1",
                        "rater": "A",
                        "notes": "",
                    }
                )

            # Rater B
            path_b = Path(tmpdir) / "rater_b.csv"
            with open(path_b, "w", newline="", encoding="utf-8") as f:
                w = csv.DictWriter(
                    f,
                    fieldnames=["qid", "model", "precision", "answer", "rating", "rater", "notes"],
                )
                w.writeheader()
                w.writerow(
                    {
                        "qid": "q1",
                        "model": "m1",
                        "precision": "4-bit",
                        "answer": "A",
                        "rating": "2",
                        "rater": "B",
                        "notes": "",
                    }
                )
                w.writerow(
                    {
                        "qid": "q2",
                        "model": "m1",
                        "precision": "4-bit",
                        "answer": "B",
                        "rating": "1",
                        "rater": "B",
                        "notes": "",
                    }
                )

            result = compute_agreement(path_a, path_b)
            assert result["kappa"] == 1.0
            assert result["n_overlap"] == 2
            assert result["agreement_pct"] == 100.0


class TestLLMJudgeAndTeamSplit:
    """Test secondary LLM judge runner, kappa agreement, and 20% overlap split."""

    def test_run_llm_judge_batch_and_human_agreement(self):
        preds = [
            {"qid": "q1", "model": "m1", "precision": "4-bit", "parsed": {"answer_text": "15 credits", "abstained": False}},
            {"qid": "q2", "model": "m1", "precision": "4-bit", "parsed": {"answer_text": "NOT_FOUND", "abstained": True}},
            {"qid": "q3", "model": "m1", "precision": "4-bit", "error": "timeout"},
        ]
        eval_set = {
            "q1": {"question": "How many?", "gold_answer": "15 credits", "type": "numeric"},
            "q2": {"question": "What fee?", "gold_answer": "NOT_FOUND", "type": "unanswerable"},
            "q3": {"question": "Where?", "gold_answer": "Portal", "type": "factual"},
        }
        assert extract_prediction_answer(preds[2]).startswith("[ERROR:")

        responses = iter([
            '{"rating": 2, "rationale": "Exact match."}',
            '{"rating": 2, "rationale": "Abstained properly."}',
            "invalid-json",
        ])
        res = run_llm_judge_batch(preds, eval_set, judge_fn=lambda _msgs: next(responses))
        assert res["n_rated"] == 2
        assert res["n_errors"] == 1
        assert res["mean_rating"] == 2.0

        human = [
            HumanRating(qid="q1", model="m1", precision="4-bit", rating=2, rater="D"),
            HumanRating(qid="q2", model="m1", precision="4-bit", rating=2, rater="D"),
        ]
        agree = evaluate_judge_vs_human(res["ratings"], human)
        assert agree["n_overlap"] == 2
        assert agree["kappa"] == 1.0
        assert agree["agreement_pct"] == 100.0

    def test_build_stratified_rating_sheets_with_overlap(self, tmp_path: Path):
        preds = [
            {"qid": f"q{i}", "model": "qwen3-8b", "precision": "4-bit", "parsed": {"answer_text": f"Ans {i}", "abstained": False}}
            for i in range(10)
        ]
        eval_set = {
            f"q{i}": {"question": f"Q{i}?", "gold_answer": f"Gold {i}", "type": "factual" if i % 2 == 0 else "numeric"}
            for i in range(10)
        }
        manifest = build_stratified_rating_sheets(
            preds, eval_set, tmp_path, per_system=10, overlap_ratio=0.20, seed=42
        )
        assert manifest["n_unique_items"] == 10
        assert manifest["n_overlap_items"] == 2
        assert sum(manifest["per_rater_counts"].values()) == 12  # 8 single + 2*2 overlap
        for rater in ("A", "B", "C", "D"):
            assert (tmp_path / f"ratings_{rater}.csv").is_file()
        assert (tmp_path / "assignment_manifest.json").is_file()
