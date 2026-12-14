"""Tests for Member D Week 4 modules: source locator, answer classes, batched judge/NLI."""

from __future__ import annotations

import json

import pytest

from regqa.analysis.answer_classes import (
    ANSWER_CLASSES,
    CLASS_ORDER,
    assign_class,
    attribute_answer,
    soft_abstention_kind,
    word_count,
)
from regqa.analysis.source_locator import DEFAULT_PDF, load_section_lines, locate_span
from regqa.evaluation import faithfulness as faith
from regqa.evaluation.judge import parse_batch_judge_response, run_batched_judge

needs_pdf = pytest.mark.skipif(not DEFAULT_PDF.is_file(), reason="handbook PDF not present")


# --------------------------------------------------------------------- classes
def _cls(**kw):
    base = dict(
        error=None,
        answerable=True,
        abstained=False,
        format_ok=True,
        strict_correct=False,
        matched_facts=0,
        citation_hits_gold=False,
        evidence_in_context=True,
        refusal_kind=None,
    )
    base.update(kw)
    return assign_class(**base)


def test_class_table_is_complete_and_ordered():
    assert set(CLASS_ORDER) == set(ANSWER_CLASSES)
    assert [ANSWER_CLASSES[c]["code"] for c in CLASS_ORDER] == [f"K{i}" for i in range(1, 12)]


@pytest.mark.parametrize(
    ("kw", "expected"),
    [
        ({"error": {"code": "TIMEOUT"}}, "service_error"),
        ({"refusal_kind": "not_found_variant", "format_ok": False}, "noncontract_abstention"),
        ({"format_ok": False}, "format_failure"),
        ({"answerable": False, "abstained": True}, "correct_abstention"),
        ({"answerable": False}, "false_answer"),
        ({"abstained": True, "evidence_in_context": False}, "justified_abstention"),
        ({"abstained": True, "evidence_in_context": True}, "over_abstention"),
        (
            {"strict_correct": True, "matched_facts": 2, "citation_hits_gold": True},
            "correct_grounded",
        ),
        ({"strict_correct": True, "matched_facts": 2}, "correct_weak_citation"),
        ({"matched_facts": 1}, "partial"),
        ({}, "incorrect"),
    ],
)
def test_assign_class_precedence(kw, expected):
    assert _cls(**kw) == expected


def test_soft_abstention_detection():
    assert soft_abstention_kind("NOT_FOUND\n\nSources: [1]", 0) == "not_found_variant"
    assert (
        soft_abstention_kind("The prerequisite is not specified in the context.", 0)
        == "verbal_refusal"
    )
    # hedged fabrication: refusal only in a later sentence -> stays an answer
    assert (
        soft_abstention_kind(
            "Submit the thesis to the library. The context does not specify more.", 0
        )
        is None
    )
    # a key fact was matched -> it is an (incomplete) answer, not a refusal
    assert soft_abstention_kind("It is 60, other details are not mentioned.", 1) is None
    assert word_count("1 SKS = 50 menit") == 4


# --------------------------------------------------------------------- locator
@needs_pdf
def test_locator_matches_member_d_annotated_quotes():
    sections = load_section_lines()
    cases = [
        ("8.5", "class session for three hours per week", 69, 62, "tiga jam per minggu"),
        (
            "9.3",
            "The minimum passing grade for each field of Comprehensive Exam TA is",
            71,
            64,
            "Nilai minimal kelulusan",
        ),
        (
            "4.2",
            "Meanwhile, 1 credit unit of practicum is equivalent to 170 minutes of activity.",
            15,
            8,
            "170 menit",
        ),
        ("6.1.3", "1-2 years", 20, 13, "1-2 tahun"),
    ]
    for sid, probe, page, printed, id_text in cases:
        sec = sections[sid]
        flat = " ".join(" ".join(x.split()) for x in sec.en_lines if x.strip())
        start = flat.find(probe)
        assert start >= 0, (sid, probe)
        loc = locate_span(sid, flat[start : start + len(probe)], sections)
        assert loc is not None
        assert (loc.page, loc.printed_page) == (page, printed)
        assert id_text.lower() in loc.id_excerpt.lower(), loc.label
        assert loc.chapter == sid.split(".")[0]
        assert loc.label.startswith(f"Bab {loc.chapter} > §{sid}")


@needs_pdf
def test_attribute_answer_points_to_gold_section():
    sections = load_section_lines()
    sec = sections["8.5"]
    chunk = {
        "chunk_id": "8.5:1",
        "section_ids": ["8.5"],
        "text": "[Chapter 8 > Article 8.5] x\n" + "\n".join(sec.en_lines),
    }
    rows, support = attribute_answer(
        "Students attend the KP class for three hours per week.", [chunk], [1], ["8.5"], sections
    )
    assert support == "gold"
    assert rows[0]["location"]["page"] == 69


# --------------------------------------------------------------------- judge
def test_batch_judge_parse_and_resume(tmp_path):
    items = [
        {"id": f"i{i}", "question": "q", "gold_answer": "g", "model_answer": "a"} for i in range(5)
    ]
    calls = []

    def fake(msgs):
        payload = json.loads(msgs[-1]["content"].split("ITEMS:\n", 1)[1])
        calls.append(len(payload))
        return (
            "```json\n"
            + json.dumps([{"id": p["id"], "rating": 2, "rationale": "ok"} for p in payload])
            + "\n```"
        )

    cache = tmp_path / "judge.jsonl"
    done = run_batched_judge(
        items, cache_path=cache, judge_fn=fake, batch_size=2, delay_s=0, max_calls=2
    )
    assert len(done) == 4 and calls == [2, 2]
    done = run_batched_judge(items, cache_path=cache, judge_fn=fake, batch_size=2, delay_s=0)
    assert len(done) == 5 and calls == [2, 2, 1]  # resumed: only the missing item

    with pytest.raises(ValueError):
        parse_batch_judge_response('[{"id": "a", "rating": 2}]', ["a", "b"])


# --------------------------------------------------------------------- NLI batching
def test_nli_batched_scores_and_cache(monkeypatch):
    faith._ENTAILMENT_CACHE.clear()
    seen = []

    def fake_pipeline(payloads, top_k=None, truncation=True, batch_size=16):
        seen.append(len(payloads))
        return [
            [
                {"label": "entailment", "score": 0.9 if "40" in p["text"] else 0.1},
                {"label": "neutral", "score": 0.05},
            ]
            for p in payloads
        ]

    monkeypatch.setattr(faith, "_get_nli_pipeline", lambda: fake_pipeline)
    ctx = ["Students may take up to 40 credit units.", "Unrelated passage."]
    r1 = faith.check_faithfulness("Maximum load is 40 credits.", ctx)
    r2 = faith.check_faithfulness("Maximum load is 40 credits.", ctx)  # cached
    assert r1.faithfulness_score == 1.0 and r1.claims[0].best_passage_idx == 0
    assert r2.num_supported == 1
    assert seen == [2]  # second call fully served from cache


def test_claim_cleaning_drops_headers_and_markdown():
    claims = faith.split_into_claims(
        "**Requirements:**\n* **Credits:** at least 120 credit units [1].\n2. Background\n"
        "Sources: [1]"
    )
    assert claims == ["Credits: at least 120 credit units ."]


def test_window_premises_pick_the_evidence_sentence():
    passage = (
        "The KP proposal is submitted online. The topic evaluator examines the feasibility "
        "of the topic. Proposals are valid for 1 semester."
    )
    wins = faith.passage_windows(passage)
    assert "Proposals are valid for 1 semester." in wins and len(wins) == 6
    best = faith.candidate_premises("Proposals stay valid for 1 semester.", [passage, "x y z"])
    assert best[0] == (0, "Proposals are valid for 1 semester.")


def test_window_mode_scores_windows_not_whole_passage(monkeypatch):
    faith._ENTAILMENT_CACHE.clear()
    premises: list[str] = []

    def fake_pipeline(payloads, top_k=None, truncation=True, batch_size=16):
        premises.extend(p["text"] for p in payloads)
        return [
            [{"label": "entailment", "score": 0.9 if len(p["text"]) < 60 else 0.01}]
            for p in payloads
        ]

    monkeypatch.setattr(faith, "_get_nli_pipeline", lambda: fake_pipeline)
    monkeypatch.setattr(faith, "PREMISE_MODE", "window")
    ctx = ["Intro sentence about the faculty. Students may take up to 40 credit units. More."]
    r = faith.check_faithfulness("Students may take 40 credit units.", ctx)
    assert r.faithfulness_score == 1.0
    # at most WINDOW_TOP_K short premises, best lexical match first
    assert len(premises) <= faith.WINDOW_TOP_K
    assert premises[0] == "Students may take up to 40 credit units."
