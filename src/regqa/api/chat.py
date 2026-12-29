"""Live chat: hybrid search, conversation memory and a streamed, cited answer.

Runs beside /api/ask, which keeps serving the saved experiment answers.
Events (server-sent, one JSON object each): status, sources, token, done, error.
"""

from __future__ import annotations

import json
import os
import re
import time
from collections.abc import Iterable, Iterator
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from regqa.api import pages
from regqa.api.schemas import SourceCitation
from regqa.generation.number_check import check_numbers
from regqa.generation.prompt_builder import PromptBuilder
from regqa.retrieval import live
from regqa.utils.logging import get_logger

logger = get_logger("regqa.api.chat")
router = APIRouter(prefix="/api", tags=["Live chat"])
prompt_builder = PromptBuilder("configs/prompts/chat_v1.yaml")

GROQ_URL = "https://api.groq.com/openai/v1"
DEFAULT_MODEL = "qwen/qwen3.8-27b"  # best strict score on the locked test split
HANDBOOK = "Buku Panduan S1 Teknik Informatika 2024"
REFUSAL = "NOT_FOUND"
MARKER = re.compile(r"\s*\[(\d+)\]")

# Matched against the whole message, so "halo, syarat KP apa?" is still a question.
_NAMES = r"(?: (?:kak|min|admin|bot|semua|semuanya|ya|there|all))*"
SMALL_TALK = [
    ("greeting", re.compile(
        r"(?:h+a+l+o+|h+a+i+|h+i+|hello|hey|p|tes|test|ass?alamu ?ala[iy]kum.*"
        rf"|selamat (?:pagi|siang|sore|malam)|good (?:morning|afternoon|evening)){_NAMES}")),
    ("thanks", re.compile(
        r"(?:oke?|ok|sip|baik)|(?:(?:oke?|ok|sip|baik) )?"
        r"(?:terima ?kasih|makasih|thanks|thank you|thx)"
        rf"(?: banyak| so much| a lot)?{_NAMES}")),
    ("about", re.compile(
        r"(?:kamu|anda) siapa|siapa (?:kamu|anda)|(?:kamu )?bisa apa(?: saja| aja)?"
        r"|who are you|what can you do")),
]
NOTICES: dict[str, dict[live.Language, str]] = {
    "greeting": {
        "id": "Halo! Mau tanya apa tentang peraturan akademik?",
        "en": "Hello! What would you like to know about the academic rules?",
    },
    "thanks": {
        "id": "Sama-sama! Kalau ada peraturan lain yang belum jelas, tanyakan saja.",
        "en": "You're welcome! Ask me whenever another rule is unclear.",
    },
    "about": {
        "id": "Saya mencari jawaban di buku panduan akademik dan menunjukkan halamannya. "
              "Coba tanya soal Kerja Praktik, Tugas Akhir, cuti, atau biaya kuliah.",
        "en": "I look up answers in the academic handbooks and show you the page. "
              "Try practical work, the final project, leave or tuition fees.",
    },
    "unclear": {
        "id": "Pertanyaannya belum terbaca. Coba tulis dengan kata-kata.",
        "en": "I could not read that question. Try writing it in words.",
    },
    "off_topic": {
        "id": "Sepertinya itu tidak dibahas di buku panduan akademik. "
              "Coba tanya soal Kerja Praktik, Tugas Akhir, cuti, atau biaya kuliah.",
        "en": "That does not seem to be covered by the academic handbooks. "
              "Try practical work, the final project, leave or tuition fees.",
    },
}


def small_talk(question: str) -> str | None:
    words = " ".join(live.WORD.findall(question.casefold()))
    if not re.search(r"[^\W\d_]", words):
        return "unclear"
    return next((kind for kind, pattern in SMALL_TALK if pattern.fullmatch(words)), None)


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=1000, pattern=r"\S")
    history: list[ChatTurn] = Field(default_factory=list, max_length=6)


class ModelNotConfiguredError(RuntimeError):
    """No key is set for the answer model."""


def llm_config() -> tuple[str, str, str]:
    """Return base URL, key and model. Any OpenAI-compatible server works, local ones included."""
    url = os.getenv("REGQA_LLM_BASE_URL", "").strip()
    key = os.getenv("REGQA_LLM_API_KEY", "").strip()
    # The Groq key only ever goes to Groq. It is shared with the experiments, so as in /ask it
    # answers visitors only in live-hosted mode. REGQA_LLM_API_KEY is meant for the chat alone.
    if not url:
        url = GROQ_URL
        if not key and os.getenv("REGQA_API_MODE") == "live-hosted":
            key = os.getenv("GROQ_API_KEY", "").strip()
    return url, key, os.getenv("REGQA_LLM_MODEL", "").strip() or DEFAULT_MODEL


def stream_model(messages: list[dict[str, str]]) -> Iterator[str]:
    url, key, model = llm_config()
    if not key:
        raise ModelNotConfiguredError
    from openai import OpenAI

    client = OpenAI(base_url=url, api_key=key, timeout=60.0, max_retries=1)
    with client.chat.completions.create(
        model=model, messages=messages, temperature=0.0, max_tokens=700, stream=True
    ) as stream:
        for chunk in stream:
            if chunk.choices and chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content


def visible(pieces: Iterable[str]) -> Iterator[str]:
    """Drop a leading <think> block and hold back text that may still become NOT_FOUND."""
    held, started = "", False
    for piece in pieces:
        if started:
            yield piece
            continue
        held = (held + piece).lstrip()
        if "<think>".startswith(held) or held.startswith("<think>"):
            if "</think>" not in held:
                continue
            held = held.split("</think>", 1)[1].lstrip()
        if held and not REFUSAL.startswith(held.strip()) and not held.startswith(REFUSAL):
            started = True
            yield held
    if not started and held and not held.startswith("<think>"):
        yield held


def citations(passages: list[live.Passage], language: live.Language) -> list[dict[str, Any]]:
    chapter, page = ("Bab", "hlm.") if language == "id" else ("Chapter", "p.")
    return [
        SourceCitation(
            passage_idx=number,
            section_id=p.section_id,
            chapter=(p.document or f"{chapter} {p.section_id.split('.')[0]}")
            + f", {page} {pages.printed_page(p.section_id, p.page_start)}"
            + (f"-{pages.printed_page(p.section_id, p.page_end)}"
               if p.page_end != p.page_start else ""),
            article=p.title,
            text=p.text,
        ).model_dump()
        for number, p in enumerate(passages, 1)
    ]


def error_event(error: Exception) -> dict[str, Any]:
    status = getattr(error, "status_code", None)
    if status == 429:
        return {"type": "error", "code": "BUSY",
                "message": "Model sedang penuh. Tunggu sebentar, lalu coba lagi."}
    if status in (401, 403):
        return {"type": "error", "code": "KEY_REJECTED",
                "message": "Kunci model ditolak. Periksa pengaturan server."}
    return {"type": "error", "code": "MODEL_UNAVAILABLE",
            "message": "Model tidak bisa dihubungi. Coba lagi."}


def answer_events(request: ChatRequest) -> Iterator[dict[str, Any]]:
    started = time.perf_counter()
    retriever = live.get_retriever()
    question = request.question.strip()
    previous = next((t.content for t in reversed(request.history) if t.role == "user"), None)
    language = retriever.language(question)
    notice = small_talk(question)
    if not notice and not retriever.on_topic(question, previous, language):
        notice = "off_topic"
    if notice:
        # No passages: the books stay closed and no model is called.
        yield {"type": "done", "answer_text": NOTICES[notice][language], "notice": notice,
               "cited": [], "abstained": notice == "off_topic", "model": "",
               "latency_s": round(time.perf_counter() - started, 2)}
        return
    passages = retriever.search(question, previous, language=language)
    yield {"type": "sources", "sources": citations(passages, language),
           "retrieval": retriever.method, "language": language}

    context = [
        {"text": p.indexed if p.document else f"{HANDBOOK} {p.indexed}"} for p in passages
    ]
    system, current = prompt_builder.build_rag_messages(question, context)
    history = [
        # Old passage numbers point at other passages, so they are removed from the memory.
        {"role": t.role, "content": MARKER.sub("", t.content)}
        for t in request.history
    ]
    system["content"] += f"\nToday is {date.today().isoformat()}."
    text = ""
    if passages:
        for piece in visible(stream_model([system, *history, current])):
            text += piece
            if not REFUSAL.startswith(text.strip()) and not text.startswith(REFUSAL):
                yield {"type": "token", "text": piece}
        if not text.strip():
            raise RuntimeError("The model returned no visible answer")

    abstained = not passages or text.strip().startswith(REFUSAL)
    valid = range(1, len(passages) + 1)
    cited = sorted({int(n) for n in MARKER.findall(text) if int(n) in valid})
    evidence = [p for n, p in enumerate(passages, 1) if n in cited] or passages
    # Repeating the question, a book year or today's date is not a claim to check.
    known = [question, HANDBOOK, date.today().isoformat(), *(p.indexed for p in evidence)]
    checked, unsupported = (0, []) if abstained else check_numbers(text, " ".join(known))
    yield {
        "type": "done",
        "answer_text": REFUSAL if abstained else MARKER.sub(
            lambda m: m[0] if int(m[1]) in valid else "", text).strip(),
        "cited": [] if abstained else cited,
        "abstained": abstained,
        "numbers": {"checked": checked, "unsupported": unsupported},
        "model": llm_config()[2],
        "latency_s": round(time.perf_counter() - started, 2),
    }


def event_stream(request: ChatRequest) -> Iterator[str]:
    def send(event: dict[str, Any]) -> str:
        return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"

    try:
        for event in answer_events(request):
            yield send(event)
    except ModelNotConfiguredError:
        yield send({"type": "error", "code": "MODEL_NOT_CONFIGURED",
                    "message": "Model belum tersambung, jadi hanya kutipannya yang tersedia."})
    except Exception as error:
        # The message may contain request details, so only the type is logged.
        logger.error("Live chat failed: %s", type(error).__name__)
        yield send(error_event(error))


@router.post("/chat", response_class=StreamingResponse)
def chat(request: ChatRequest) -> StreamingResponse:
    """Answer any handbook question. The response is a server-sent event stream."""
    return StreamingResponse(
        event_stream(request),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
