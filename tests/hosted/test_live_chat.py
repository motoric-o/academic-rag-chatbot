"""Live chat: search over the real handbook, streaming, memory and refusals. No network."""

import json

import numpy as np
import pytest
from fastapi.testclient import TestClient

from regqa.api import chat
from regqa.api.main import app
from regqa.generation.number_check import check_numbers
from regqa.retrieval import live
from regqa.retrieval.live import LiveRetriever, approximate_tokens, detect_language


@pytest.fixture(scope="module")
def engine() -> LiveRetriever:
    return LiveRetriever(load_models=False, documents=[])


@pytest.fixture
def ask(engine, monkeypatch):
    monkeypatch.setattr(live, "_instance", engine)
    prompts = []

    def run(pieces, question="Berapa kali bimbingan KP?", history=()):
        def fake(messages):
            prompts.append(messages)
            yield from pieces

        monkeypatch.setattr(chat, "stream_model", fake)
        body = {"question": question, "history": list(history)}
        response = TestClient(app).post("/api/chat", json=body)
        assert response.status_code == 200
        lines = response.text.strip().split("\n\n")
        return [json.loads(line.removeprefix("data: ")) for line in lines]

    run.prompts = prompts
    return run


def test_catalogue_is_split_per_course_and_every_passage_fits(engine):
    for passages in engine.passages.values():
        assert len({p.title for p in passages if p.section_id in ("7.1", "7.2")}) > 50
        assert max(approximate_tokens(p.indexed) for p in passages) <= 384
        assert {p.section_id for p in passages} >= {"4.2", "8.1", "8.4", "9.1"}


@pytest.mark.parametrize(
    ("question", "language", "section"),
    [
        ("Kalau bimbingan KP kurang gimana?", "id", "8.4"),
        ("What minimum GPA is needed to take practical work?", "en", "8.1"),
    ],
)
def test_search_uses_the_language_of_the_question(engine, question, language, section):
    assert detect_language(question) == language
    assert engine.search(question)[0].section_id == section


def test_follow_up_keeps_the_topic(engine):
    def first(*args):
        return next(p.section_id for p in engine.search(*args) if p.section_id in ("8.1", "9.1"))

    assert first("Terus syaratnya apa?") == "8.1"
    assert first("Terus syaratnya apa?", "Saya mau ambil Tugas Akhir") == "9.1"


def test_dense_search_and_reranker_change_the_order():
    class Encoder:
        def encode(self, texts, **_):
            return np.array([[float("112" in t or "target" in t), 1e-3] for t in texts])

    class Reranker:
        def predict(self, pairs):
            return [float(text.startswith("[Bab 10 ")) for _, text in pairs]

    engine = LiveRetriever(
        load_models=False, documents=[], encoder=Encoder(), reranker=Reranker()
    )
    assert engine.method == "hybrid+rerank"
    engine.settings.candidates = 500
    assert engine.search("target")[0].section_id == "10"


def test_answer_streams_with_valid_citations_only(ask):
    events = ask(["Minimal 8", " kali [1].", " Lihat juga [9]."])
    assert [e["type"] for e in events] == ["sources", "token", "token", "token", "done"]
    assert events[0]["sources"][0]["section_id"] == "8.4"
    assert events[-1]["cited"] == [1]
    assert events[-1]["answer_text"] == "Minimal 8 kali [1]. Lihat juga."


def test_history_reaches_the_model_without_old_passage_numbers(ask):
    history = [
        {"role": "user", "content": "Berapa kali bimbingan KP?"},
        {"role": "assistant", "content": "Minimal 8 kali [2]."},
    ]
    ask(["Turun satu grade [1]."], "Kalau kurang gimana?", history)
    messages = ask.prompts[-1]
    assert [m["role"] for m in messages] == ["system", "user", "assistant", "user"]
    assert messages[2]["content"] == "Minimal 8 kali."


@pytest.mark.parametrize("pieces", [["NOT", "_FOUND"], ["NOT_FOUND", " Sources: [1]"]])
def test_refusal_is_never_streamed_as_text(ask, pieces):
    events = ask(pieces)
    assert [e["type"] for e in events] == ["sources", "done"]
    assert events[-1]["abstained"] and events[-1]["cited"] == []


def test_reasoning_block_is_hidden(ask):
    events = ask(["<thi", "nk>rahasia", "</think>\n\n", "Delapan [1]."])
    assert [e["text"] for e in events if e["type"] == "token"] == ["Delapan [1]."]


def test_missing_key_still_returns_the_passages(engine, monkeypatch):
    monkeypatch.setattr(live, "_instance", engine)
    for name in ("GROQ_API_KEY", "REGQA_LLM_API_KEY", "REGQA_LLM_BASE_URL"):
        monkeypatch.delenv(name, raising=False)
    text = TestClient(app).post("/api/chat", json={"question": "Syarat KP?"}).text
    assert '"type": "sources"' in text and "MODEL_NOT_CONFIGURED" in text


def test_groq_key_is_not_sent_to_another_server(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-groq")
    monkeypatch.setenv("REGQA_LLM_BASE_URL", "http://127.0.0.1:11434/v1")
    monkeypatch.delenv("REGQA_LLM_API_KEY", raising=False)
    assert chat.llm_config()[1] == ""


@pytest.mark.parametrize(("mode", "key"), [("replay", ""), ("live-hosted", "test-groq")])
def test_the_experiment_key_answers_visitors_only_in_live_mode(monkeypatch, mode, key):
    for name in ("REGQA_LLM_API_KEY", "REGQA_LLM_BASE_URL"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("GROQ_API_KEY", "test-groq")
    monkeypatch.setenv("REGQA_API_MODE", mode)
    assert chat.llm_config()[1] == key


@pytest.mark.parametrize("question", ["", "   ", "a" * 1001])
def test_invalid_question_is_rejected(question):
    assert TestClient(app).post("/api/chat", json={"question": question}).status_code == 422


@pytest.mark.parametrize(
    ("question", "language"),
    [("internship supervision frequency", "en"), ("Kerja Praktik", "id"), ("wisuda", "id")],
)
def test_language_of_a_question_without_small_words(engine, question, language):
    assert engine.language(question) == language


@pytest.mark.parametrize(
    ("question", "notice"),
    [("Halo kak!", "greeting"), ("oke makasih ya", "thanks"), ("???", "unclear"),
     ("halo, syarat KP apa?", None), ("Tes masuk apa saja?", None)],
)
def test_small_talk_opens_no_book_and_calls_no_model(ask, question, notice):
    events = ask(["Jawaban [1]."], question)
    assert events[-1].get("notice") == notice
    assert (len(events) == 1 and not ask.prompts) == (notice is not None)


def test_a_question_far_from_every_passage_is_off_topic(ask, engine, monkeypatch):
    monkeypatch.setattr(engine, "on_topic", lambda *_: False)
    [event] = ask(["Jakarta [1]."], "Siapa presiden Indonesia?")
    assert event["notice"] == "off_topic" and event["abstained"] and not ask.prompts


def test_topic_needs_a_close_passage():
    class Encoder:
        def encode(self, texts, **_):
            return np.array([[1.0, 0.0] if "KP" in t else [0.0, 1.0] for t in texts])

    engine = LiveRetriever(load_models=False, documents=[], encoder=Encoder())
    engine.vectors["id"] = np.array([[1.0, 0.0]])
    assert engine.on_topic("Syarat KP?", None, "id")
    assert not engine.on_topic("Harga emas?", None, "id")
    assert engine.on_topic("Syaratnya?", "Mau ambil KP", "id")
    assert not engine.on_topic("Siapa presiden Amerika?", "Mau ambil KP", "id")


def test_a_number_missing_from_the_cited_passage_is_reported(ask):
    done = ask(["Minimal delapan kali, pembimbing lapangan 5 kali [1]."])[-1]
    assert done["numbers"] == {"checked": 2, "unsupported": ["5"]}


def test_page_numbers_match_the_printed_book(ask):
    chapter = ask(["Minimal 8 kali [1]."])[0]["sources"][0]["chapter"]
    assert chapter == "Bab 8, hlm. 61-62"


@pytest.mark.parametrize(
    ("answer", "evidence", "missing"),
    [
        ("Rp 100.000 dan IPK 2,75 [3]", "Rp. 100.000; IPK 2.75", []),
        ("dua belas SKS, 20 SKS", "12 SKS, dua puluh SKS", []),
        ("1. salah satu\n2. IN270", "", []),
        ("1,5 juta atau 144 SKS", "Rp 1.500.000 dan 140 SKS", ["144"]),
    ],
)
def test_numbers_are_compared_by_value(answer, evidence, missing):
    assert check_numbers(answer, evidence)[1] == missing


def test_the_first_question_does_not_wait_for_the_search_model(monkeypatch):
    monkeypatch.setattr(live, "_instance", None)
    assert live.get_retriever().method == "bm25"
