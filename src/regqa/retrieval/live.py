"""Hybrid search for unseen questions in the live chat.

The experiments read the frozen cache in data/cache. This engine never writes there.
Build the index ahead of time with: python -m regqa.retrieval.live [--download]
"""

from __future__ import annotations

import argparse
import os
import re
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass, replace
from functools import lru_cache
from pathlib import Path
from threading import Lock
from typing import Any, Literal

import numpy as np
import yaml
from pydantic import BaseModel, ConfigDict, Field
from rank_bm25 import BM25Okapi

from regqa.ingest.add_document import Document, load_documents
from regqa.ingest.artifacts import read_corpus, sha256
from regqa.ingest.structure import Section
from regqa.retrieval.chunking import SENTENCE, ChunkLimitError, section_header, split_section
from regqa.retrieval.settings import load_settings
from regqa.utils.logging import get_logger

logger = get_logger("regqa.retrieval.live")
Language = Literal["id", "en"]

CORPORA: dict[Language, Path] = {
    "id": Path("data/source_id/corpus.json"),
    "en": Path("data/source_en/corpus.json"),
}
HEADERS: dict[Language, str] = {
    "id": "[Bab {chapter} > Pasal {article}]",
    "en": "[Chapter {chapter} > Article {article}]",
}
WORD = re.compile(r"\w+")
ENGLISH = set(
    "what which when where who how why is are was does do did can could should must may the an of "
    "to for if my i in and with there many much".split()
)
INDONESIAN = set(
    "apa apakah berapa kapan dimana siapa bagaimana gimana kenapa mengapa yang dan di ke dari "
    "untuk buat kalau jika saya aku boleh bisa harus adalah dengan tidak nggak gak itu ini "
    "ada".split()
)
# A catalogue entry starts on the line above its course code.
COURSE = re.compile(
    r"(?m)^[ \t]*[^\n:]{2,40}:[ \t]*(?P<name>[^\n]+)\n+[ \t]*(?:Kode|Code)[^\n:]*:"
)


def keywords(text: str) -> list[str]:
    """Words that carry meaning. "syaratnya" and "syarat" count as the same word."""
    words = (word.removesuffix("nya") or word for word in WORD.findall(text.casefold()))
    return [word for word in words if word not in INDONESIAN and word not in ENGLISH]


class LiveSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reranker_model: str | None = None
    reranker_revision: str | None = None
    chunk_tokens: int = Field(384, gt=32)
    candidates: int = Field(20, gt=0)
    top_k: int = Field(5, gt=0)
    rrf_k: int = Field(60, gt=0)
    min_similarity: float = Field(0.0, ge=0, le=1)
    aliases: dict[str, str] = Field(default_factory=dict)


@dataclass(frozen=True)
class Passage:
    section_id: str
    title: str
    text: str
    page_start: int
    page_end: int
    header: str
    document: str = ""  # empty for the handbook of the study program

    @property
    def indexed(self) -> str:
        return f"{self.header}\n{self.text}"


def detect_language(text: str) -> Language:
    words = WORD.findall(text.casefold())
    english = sum(word in ENGLISH for word in words)
    return "en" if english > sum(word in INDONESIAN for word in words) else "id"


def approximate_tokens(text: str) -> int:
    return len(text) // 4 + 1


def entries(section: Section) -> list[tuple[str, str]]:
    """Split the course catalogue into one entry per course. Other sections stay whole."""
    body = section["text"]
    starts = list(COURSE.finditer(body))
    if len(starts) < 3:
        return [(section["title"], body)]
    bounds = [0, *(match.start() for match in starts[1:]), len(body)]
    return [
        (f"{section['title']}: {match['name'].strip()}", body[start:end].strip())
        for match, start, end in zip(starts, bounds[:-1], bounds[1:], strict=True)
    ]


def split_long(text: str, limit: int) -> list[str]:
    """Split text whose sentences exceed the limit, first by sentence and then by word."""
    parts = [""]
    for sentence in SENTENCE.split(text):
        whole = approximate_tokens(sentence) <= limit
        for unit in [sentence] if whole else sentence.split():
            joined = f"{parts[-1]} {unit}".strip()
            if parts[-1] and approximate_tokens(joined) > limit:
                parts.append(unit)
            else:
                parts[-1] = joined
    return parts


def make_passages(sections: Sequence[Section], language: Language, limit: int) -> list[Passage]:
    passages = []
    for section in sections:
        for title, body in entries(section):
            header = section_header({**section, "title": title}, HEADERS[language])
            try:
                parts = [
                    text.removeprefix(header).strip()
                    for text, _ in split_section(
                        header, body, approximate_tokens, limit, limit // 8
                    )
                ]
            except ChunkLimitError:
                parts = split_long(body, limit - approximate_tokens(header))
            passages.extend(
                Passage(
                    section["section_id"],
                    title,
                    part,
                    section["page_start"],
                    section["page_end"],
                    header,
                )
                for part in parts
                if part
            )
    return passages


def document_passages(document: Document, limit: int) -> list[Passage]:
    return [
        replace(
            p,
            document=document["name"],
            header=f"[{document['name']} > Pasal {p.section_id.partition('-')[2]} {p.title}]",
        )
        for p in make_passages(document["sections"], "id", limit)
    ]


class LiveRetriever:
    """BM25 and dense search over the handbook in the language of the question.

    Added documents exist in Indonesian only, so both languages search the same text.
    """

    def __init__(
        self,
        settings: LiveSettings | None = None,
        *,
        corpora: dict[Language, Path] | None = None,
        documents: list[Document] | None = None,
        encoder: Any = None,
        reranker: Any = None,
        load_models: bool = True,
        download: bool = False,
        cache_dir: Path = Path(".tmp/live_index"),
    ) -> None:
        self.settings = settings or LiveSettings.model_validate(
            yaml.safe_load(Path("configs/live.yaml").read_text(encoding="utf-8"))
        )
        self.encoder = encoder
        self.reranker = reranker
        self.encoder_name: str | None = None
        self.passages: dict[Language, list[Passage]] = {}
        self.bm25: dict[Language, BM25Okapi] = {}
        self.vocabulary: dict[Language, set[str]] = {}
        self._vector = lru_cache(maxsize=256)(lambda text: self._embed([text])[0])
        self.vectors: dict[Language, np.ndarray] = {}
        if documents is None:
            documents = [] if corpora else load_documents()
        limit = self.settings.chunk_tokens
        extra = [p for document in documents for p in document_passages(document, limit)]
        self.sections = {s["section_id"]: (d, s) for d in documents for s in d["sections"]}
        for language, path in (corpora or CORPORA).items():
            sections = read_corpus(path.read_bytes(), language=language)["sections"]
            own = make_passages(sections, language, limit)
            passages = own + extra
            self.passages[language] = passages
            readable = passages if language == "id" else own
            self.vocabulary[language] = {w for p in readable for w in keywords(p.indexed)}
            self.bm25[language] = BM25Okapi([keywords(p.indexed) for p in passages])
        if load_models:
            self._load_models(download)
        if self.encoder is not None:
            # Embedded apart from the handbook, so a new document leaves the other vectors cached.
            added = [self._embed_passages(extra, cache_dir)] if extra else []
            for language, passages in self.passages.items():
                own = passages[: len(passages) - len(extra)]
                self.vectors[language] = np.vstack([self._embed_passages(own, cache_dir), *added])

    @property
    def method(self) -> str:
        base = "hybrid" if self.encoder is not None else "bm25"
        return f"{base}+rerank" if self.reranker is not None else base

    def _load_models(self, download: bool) -> None:
        # The server only reads local files, so a question never starts a large download.
        cache = Path(".tmp/huggingface").resolve()
        os.environ.setdefault("HF_HOME", str(cache))
        os.environ.setdefault("HF_HUB_CACHE", str(cache / "hub"))
        # Otherwise transformers also fetches a second 2.3 GB copy of bge-m3 in the background.
        os.environ.setdefault("DISABLE_SAFETENSORS_CONVERSION", "1")
        frozen = load_settings(Path("configs/retrieval.yaml"))
        try:
            from sentence_transformers import CrossEncoder, SentenceTransformer

            self.encoder = SentenceTransformer(
                frozen.embedding_model,
                revision=frozen.embedding_revision,
                device="cpu",
                local_files_only=not download,
            )
            self.encoder_name = f"{frozen.embedding_model}@{frozen.embedding_revision}"
            if self.settings.reranker_model:
                self.reranker = CrossEncoder(
                    self.settings.reranker_model,
                    revision=self.settings.reranker_revision,
                    device="cpu",
                    local_files_only=not download,
                    max_length=512,
                )
        except (ImportError, OSError, ValueError) as error:
            if download:
                raise
            logger.warning("Search model is not available locally: %s", type(error).__name__)

    def _embed(self, texts: list[str]) -> np.ndarray:
        vectors = self.encoder.encode(texts, normalize_embeddings=True, convert_to_numpy=True)
        return np.asarray(vectors, dtype=np.float32)

    def _embed_passages(self, passages: list[Passage], cache_dir: Path) -> np.ndarray:
        texts = [p.indexed for p in passages]
        if self.encoder_name is None:
            return self._embed(texts)
        key = sha256("\0".join([self.encoder_name, *texts]).encode())[:20]
        path = cache_dir / f"{key}.npy"
        if path.is_file():
            return np.load(path, allow_pickle=False)
        vectors = self._embed(texts)
        cache_dir.mkdir(parents=True, exist_ok=True)
        staged = cache_dir / f"{key}.{os.getpid()}.tmp.npy"
        np.save(staged, vectors)
        staged.replace(path)
        return vectors

    def language(self, question: str) -> Language:
        """Questions without small words, such as "thesis requirement", are told by the books."""
        words = WORD.findall(question.casefold())
        if any(word in ENGLISH or word in INDONESIAN for word in words):
            return detect_language(question)
        known = {k: sum(w in v for w in words) for k, v in self.vocabulary.items()}
        return "en" if known.get("en", 0) > known.get("id", 0) else "id"

    def on_topic(self, question: str, previous: str | None, language: Language) -> bool:
        """False when no passage is even close. Without the search model nothing is ruled out."""
        if self.encoder is None:
            return True
        similarity = float((self.vectors[language] @ self._vector(question)).max())
        if similarity >= self.settings.min_similarity:
            return True
        # A very short follow-up such as "Terus?" has no subject of its own to judge.
        return bool(previous) and len(set(keywords(question))) < 2

    def _keywords(self, query: str) -> list[str]:
        words = keywords(query)
        return words + [w for word in words for w in self.settings.aliases.get(word, "").split()]

    def search(
        self,
        question: str,
        previous: str | None = None,
        *,
        top_k: int | None = None,
        language: Language | None = None,
    ) -> list[Passage]:
        """Rank passages. A previous question adds the topic that a follow-up leaves out."""
        language = language or self.language(question)
        passages = self.passages[language]
        # ponytail: both forms count equally, so an abrupt topic change keeps some old passages.
        # Let the generator rewrite the question if that shows up in real use.
        queries = [question] if not previous else [question, f"{previous} {question}"]
        scores: dict[int, float] = {}

        def add(order: list[int]) -> None:
            for rank, index in enumerate(order, 1):
                scores[index] = scores.get(index, 0.0) + 1 / (self.settings.rrf_k + rank)

        for query in queries:
            sparse = self.bm25[language].get_scores(self._keywords(query))
            add([int(i) for i in np.argsort(-sparse, kind="stable") if sparse[i] > 0])
        if self.encoder is not None:
            for vector in map(self._vector, queries):
                add(np.argsort(-(self.vectors[language] @ vector), kind="stable").tolist())

        ranked = sorted(scores, key=lambda index: (-scores[index], index))
        if self.reranker is not None and ranked:
            ranked = ranked[: self.settings.candidates]
            relevance = self.reranker.predict([(queries[-1], passages[i].indexed) for i in ranked])
            ranked = [ranked[i] for i in np.argsort(-np.asarray(relevance), kind="stable")]
        # A long section may fill at most two places, so it cannot push out the other sources.
        seen: Counter[tuple[str, str]] = Counter()
        found: list[Passage] = []
        for passage in (passages[i] for i in ranked):
            seen[passage.section_id, passage.title] += 1
            if seen[passage.section_id, passage.title] <= 2:
                found.append(passage)
        return found[: top_k or self.settings.top_k]


_instance: LiveRetriever | None = None
_lock = Lock()


def get_retriever() -> LiveRetriever:
    """The current engine. Until warm_up is done it searches by keywords only."""
    global _instance
    with _lock:
        if _instance is None:
            _instance = LiveRetriever(load_models=False)
        return _instance


def warm_up() -> None:
    """Replace the keyword engine by the full one. Loading the model takes half a minute."""
    global _instance
    get_retriever()
    full = LiveRetriever()
    with _lock:
        _instance = full


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build the live search index")
    parser.add_argument("--download", action="store_true", help="Download missing models")
    engine = LiveRetriever(download=parser.parse_args().download)
    print(engine.method, {language: len(p) for language, p in engine.passages.items()})
