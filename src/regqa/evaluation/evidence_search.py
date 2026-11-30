"""Multi-granularity document splitting and human evidence search index.

Owner: Member D (human evaluation, document inspection & frontend data support).

Separates handbook sections into explicit structural levels:
- Paragraph units (P1, P2, ... with optional numbered item label)
- Sentence units (S1, S2, ... with global section sentence index)
- Word inverted index (word -> postings across section/paragraph/sentence)

Supports searching by paragraph, word index, or sentence index with optional
bilingual (EN <-> ID) term expansion aligned with data/glossary.yaml.
"""

from __future__ import annotations

import re
from collections import defaultdict
from dataclasses import asdict, dataclass, field
from typing import Any, Literal

PARAGRAPH_SPLIT_RE = re.compile(
    r"\n(?:[ \t]*\n)+|(?<=[.!?:)\]])\n(?=[ \t]*(?:[1-9]\d?|[a-z])[.)][ \t]+)"
)
NUMBERED_ITEM_RE = re.compile(r"^[ \t]*([1-9]\d?)[.)][ \t]+")
SENTENCE_SPLIT_RE = re.compile(
    r"(?<!\b[A-Za-z\d]\.)(?<!\b\d\d\.)(?<!\b[Nn]o\.)(?<!\b[DdMm][rs]\.)"
    r"(?<!\bProf\.)(?<!\b[Ss]\.[Kk]om\.)(?<!\betc\.)(?<!\bdsb\.)"
    r"(?<=[.!?])\s+(?=[\"\u201c(\u2022]?[A-Z0-9])"
)
WORD_TOKEN_RE = re.compile(r"[a-z0-9]+(?:[./-][a-z0-9]+)*")

STOPWORDS = frozenset(
    {
        "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
        "for", "from", "how", "if", "in", "is", "it", "may", "must", "of", "on",
        "or", "the", "to", "what", "when", "where", "which", "who", "with",
        "ada", "adalah", "akan", "atau", "bagi", "bahwa", "berdasarkan", "bila",
        "bisa", "dalam", "dan", "dari", "dapat", "dengan", "di", "harus", "ini",
        "itu", "jika", "ke", "kepada", "oleh", "pada", "para", "sebagai",
        "secara", "serta", "sudah", "telah", "tersebut", "tidak", "untuk", "yang",
    }
)

BILINGUAL_SYNONYMS: dict[str, tuple[str, ...]] = {
    "accreditation": ("akreditasi", "unggul", "lam-infokom"),
    "akreditasi": ("accreditation", "unggul"),
    "curriculum": ("kurikulum", "rektor", "sk"),
    "kurikulum": ("curriculum", "sk"),
    "decree": ("sk", "keputusan", "rektor"),
    "decrees": ("sk", "keputusan", "rektor"),
    "credit": ("sks", "kredit"),
    "credits": ("sks", "kredit"),
    "sks": ("credit", "credits"),
    "theory": ("teori", "tatap", "muka", "terstruktur", "mandiri"),
    "practicum": ("praktikum", "berpraktikum"),
    "practical": ("kerja", "praktik", "kp"),
    "internship": ("magang", "kerja", "praktik", "kp"),
    "thesis": ("tugas", "akhir", "ta", "skripsi"),
    "seminar": ("seminar", "sta", "in280"),
    "comprehensive": ("komprehensif", "ujian", "portofolio"),
    "supervision": ("bimbingan", "pembimbing", "pic", "dosen"),
    "guidance": ("bimbingan", "pembimbing"),
    "supervisor": ("pembimbing", "supervisor"),
    "mentor": ("pembimbing", "lapangan"),
    "required": ("wajib",),
    "elective": ("pilihan", "peminatan"),
    "specialization": ("peminatan", "jalur"),
    "conversion": ("konversi", "nilai", "pap"),
    "enrichment": ("pengayaan", "topik", "lanjut"),
    "research": ("penelitian", "riset"),
    "entrepreneurship": ("wirausaha", "kewirausahaan", "start-up"),
    "exchange": ("pertukaran", "pelajar"),
    "grade": ("nilai", "huruf", "mutu", "grade"),
    "gpa": ("ipk",),
    "ipk": ("gpa",),
    "attendance": ("menghadiri", "pertemuan", "kelas"),
    "upload": ("mengupload", "unggah", "dokumen", "website"),
    "defense": ("sidang", "uskp", "usta", "prasidang"),
    "pre-defense": ("prasidang",),
    "publication": ("publikasi", "paper", "poster"),
    "certification": ("sertifikasi", "cisco", "mikrotik", "aws", "huawei"),
    "contact": ("kontak", "email", "website"),
    "vision": ("visi",),
    "mission": ("misi",),
    "values": ("nilai-nilai", "integrity", "care", "excellence"),
    "mbkm": ("merdeka", "belajar", "kampus", "eksternal"),
    "penalty": ("dikurangi", "sanksi", "gagal"),
    "minutes": ("menit",),
    "duration": ("rentang", "waktu", "semester", "tahun", "lamanya"),
    "minimum": ("minimal", "setidak-tidaknya"),
}

SearchMode = Literal["paragraph", "word", "sentence"]


@dataclass
class SentenceUnit:
    """Single indexed sentence inside a section and paragraph."""

    section_id: str
    paragraph_id: str
    sentence_id: str
    global_index: int
    text: str
    words: list[str]


@dataclass
class ParagraphUnit:
    """Single indexed paragraph inside a section."""

    section_id: str
    paragraph_id: str
    paragraph_index: int
    numbered_label: str | None
    text: str
    sentences: list[SentenceUnit] = field(default_factory=list)


@dataclass
class SectionDocument:
    """Structured section decomposed into paragraphs and sentences."""

    section_id: str
    title: str
    page_start: int
    page_end: int
    text: str
    paragraphs: list[ParagraphUnit] = field(default_factory=list)


@dataclass
class WordPosting:
    """Occurrence of an indexed word inside the corpus."""

    section_id: str
    section_title: str
    paragraph_id: str
    sentence_id: str
    global_sentence_index: int
    count: int
    snippet: str


@dataclass
class EvidenceHit:
    """Ranked search hit returned at paragraph, word, or sentence granularity."""

    mode: SearchMode
    section_id: str
    section_title: str
    page_start: int
    page_end: int
    paragraph_id: str
    sentence_id: str | None
    global_sentence_index: int | None
    score: float
    matched_terms: list[str]
    text: str
    word_occurrences: int = 0


def tokenize_words(text: str, *, drop_stopwords: bool = False) -> list[str]:
    """Extract normalized lowercase word/code tokens from text."""
    raw = WORD_TOKEN_RE.findall(text.casefold())
    tokens: list[str] = []
    for tok in raw:
        clean = tok.strip(".,;:!?()[]\"'")
        if not clean:
            continue
        if drop_stopwords and clean in STOPWORDS:
            continue
        tokens.append(clean)
        # Also index sub-parts of slash/hyphen tokens (e.g., LAM-INFOKOM -> lam, infokom)
        if "-" in clean or "/" in clean:
            for part in re.split(r"[-/]", clean):
                if len(part) >= 2 and (not drop_stopwords or part not in STOPWORDS):
                    tokens.append(part)
    return list(dict.fromkeys(tokens)) if not drop_stopwords else tokens


def expand_query_terms(query: str) -> list[str]:
    """Tokenize query and add aligned bilingual EN<->ID synonyms."""
    base = tokenize_words(query, drop_stopwords=True)
    if not base:
        base = tokenize_words(query, drop_stopwords=False)
    expanded: list[str] = []
    for tok in base:
        if tok not in expanded:
            expanded.append(tok)
        for syn in BILINGUAL_SYNONYMS.get(tok, ()):
            if syn not in expanded:
                expanded.append(syn)
    return expanded


def split_into_paragraphs(section_id: str, text: str) -> list[tuple[str | None, str]]:
    """Split section body into cleaned paragraph chunks keeping numbered labels."""
    if not text.strip():
        return []
    raw_parts = PARAGRAPH_SPLIT_RE.split(text.strip())
    paragraphs: list[tuple[str | None, str]] = []
    for raw in raw_parts:
        cleaned = " ".join(line.strip() for line in raw.splitlines() if line.strip())
        if not cleaned:
            continue
        match = NUMBERED_ITEM_RE.match(cleaned)
        label = match.group(1) if match else None
        paragraphs.append((label, cleaned))
    return paragraphs


def split_into_sentences(text: str) -> list[str]:
    """Split a paragraph into clean sentences without breaking numbers/abbreviations."""
    cleaned = text.strip()
    if not cleaned:
        return []
    parts = SENTENCE_SPLIT_RE.split(cleaned)
    return [part.strip() for part in parts if part.strip()]


class MultiGranularityIndex:
    """In-memory index separating corpus into Paragraph, Sentence, and Word levels."""

    def __init__(self, sections: list[dict[str, Any]]) -> None:
        self.sections: dict[str, SectionDocument] = {}
        self.paragraphs: list[ParagraphUnit] = []
        self.sentences: list[SentenceUnit] = []
        self.word_index: dict[str, list[WordPosting]] = defaultdict(list)

        for sec in sections:
            sid = str(sec["section_id"])
            title = str(sec.get("title", ""))
            p_start = int(sec.get("page_start", 0))
            p_end = int(sec.get("page_end", p_start))
            text = str(sec.get("text", ""))

            doc = SectionDocument(
                section_id=sid,
                title=title,
                page_start=p_start,
                page_end=p_end,
                text=text,
            )

            raw_paragraphs = split_into_paragraphs(sid, text)
            global_sent_idx = 0

            for p_idx, (label, p_text) in enumerate(raw_paragraphs, start=1):
                pid = f"P{p_idx}"
                p_unit = ParagraphUnit(
                    section_id=sid,
                    paragraph_id=pid,
                    paragraph_index=p_idx,
                    numbered_label=label,
                    text=p_text,
                )

                raw_sents = split_into_sentences(p_text)
                for s_text in raw_sents:
                    global_sent_idx += 1
                    sent_id = f"S{global_sent_idx}"
                    words = tokenize_words(f"{title} {s_text}", drop_stopwords=False)
                    s_unit = SentenceUnit(
                        section_id=sid,
                        paragraph_id=pid,
                        sentence_id=sent_id,
                        global_index=global_sent_idx,
                        text=s_text,
                        words=words,
                    )
                    p_unit.sentences.append(s_unit)
                    self.sentences.append(s_unit)

                    # Populate word inverted index at sentence precision
                    word_counts: dict[str, int] = defaultdict(int)
                    for w in WORD_TOKEN_RE.findall(s_text.casefold()):
                        clean_w = w.strip(".,;:!?()[]\"'")
                        if clean_w:
                            word_counts[clean_w] += 1
                    for w, cnt in word_counts.items():
                        self.word_index[w].append(
                            WordPosting(
                                section_id=sid,
                                section_title=title,
                                paragraph_id=pid,
                                sentence_id=sent_id,
                                global_sentence_index=global_sent_idx,
                                count=cnt,
                                snippet=s_text,
                            )
                        )

                doc.paragraphs.append(p_unit)
                self.paragraphs.append(p_unit)

            self.sections[sid] = doc

    def search_paragraphs(self, query: str, top_k: int = 5) -> list[EvidenceHit]:
        """Rank paragraphs by overlap with expanded query terms and title match."""
        q_terms = expand_query_terms(query)
        if not q_terms:
            return []

        hits: list[EvidenceHit] = []
        for p in self.paragraphs:
            sec = self.sections[p.section_id]
            hay = f"{sec.title} {p.text}".casefold()
            hay_tokens = set(tokenize_words(hay))
            matched = [t for t in q_terms if t in hay_tokens or (len(t) >= 4 and t in hay)]
            if not matched:
                continue
            title_lower = sec.title.casefold()
            title_bonus = sum(0.5 for t in matched if t in title_lower)
            score = len(set(matched)) + title_bonus
            hits.append(
                EvidenceHit(
                    mode="paragraph",
                    section_id=sec.section_id,
                    section_title=sec.title,
                    page_start=sec.page_start,
                    page_end=sec.page_end,
                    paragraph_id=p.paragraph_id,
                    sentence_id=None,
                    global_sentence_index=None,
                    score=round(score, 3),
                    matched_terms=sorted(set(matched)),
                    text=p.text,
                )
            )
        hits.sort(key=lambda h: (-h.score, h.section_id, h.paragraph_id))
        return hits[:top_k]

    def search_sentences(self, query: str, top_k: int = 5) -> list[EvidenceHit]:
        """Rank individual sentences with explicit section/paragraph/sentence indices."""
        q_terms = expand_query_terms(query)
        if not q_terms:
            return []

        hits: list[EvidenceHit] = []
        for s in self.sentences:
            sec = self.sections[s.section_id]
            sent_lower = s.text.casefold()
            sent_tokens = set(s.words)
            matched = [t for t in q_terms if t in sent_tokens or (len(t) >= 4 and t in sent_lower)]
            if not matched:
                continue
            # Prefer exact phrase/number hits inside sentence text itself
            direct_body_hits = sum(1 for t in set(matched) if t in sent_lower)
            score = direct_body_hits * 1.25 + len(set(matched)) * 0.5
            hits.append(
                EvidenceHit(
                    mode="sentence",
                    section_id=sec.section_id,
                    section_title=sec.title,
                    page_start=sec.page_start,
                    page_end=sec.page_end,
                    paragraph_id=s.paragraph_id,
                    sentence_id=s.sentence_id,
                    global_sentence_index=s.global_index,
                    score=round(score, 3),
                    matched_terms=sorted(set(matched)),
                    text=s.text,
                )
            )
        hits.sort(key=lambda h: (-h.score, h.section_id, h.global_sentence_index or 0))
        return hits[:top_k]

    def search_words(self, query: str, top_k: int = 10) -> list[EvidenceHit]:
        """Look up exact inverted word-index postings across sentences."""
        q_terms = expand_query_terms(query)
        if not q_terms:
            return []

        aggregated: dict[tuple[str, str, str], dict[str, Any]] = {}
        for term in q_terms:
            for posting in self.word_index.get(term, ()):
                key = (posting.section_id, posting.paragraph_id, posting.sentence_id)
                entry = aggregated.setdefault(
                    key,
                    {
                        "posting": posting,
                        "terms": set(),
                        "occurrences": 0,
                    },
                )
                entry["terms"].add(term)
                entry["occurrences"] += posting.count

        hits: list[EvidenceHit] = []
        for entry in aggregated.values():
            p: WordPosting = entry["posting"]
            sec = self.sections[p.section_id]
            hits.append(
                EvidenceHit(
                    mode="word",
                    section_id=sec.section_id,
                    section_title=sec.title,
                    page_start=sec.page_start,
                    page_end=sec.page_end,
                    paragraph_id=p.paragraph_id,
                    sentence_id=p.sentence_id,
                    global_sentence_index=p.global_sentence_index,
                    score=float(len(entry["terms"]) * 2 + entry["occurrences"] * 0.25),
                    matched_terms=sorted(entry["terms"]),
                    text=p.snippet,
                    word_occurrences=entry["occurrences"],
                )
            )
        hits.sort(key=lambda h: (-h.score, h.section_id, h.global_sentence_index or 0))
        return hits[:top_k]

    def search(self, query: str, mode: SearchMode = "paragraph", top_k: int = 5) -> list[EvidenceHit]:
        """Dispatch search across paragraph, word, or sentence index."""
        if mode == "paragraph":
            return self.search_paragraphs(query, top_k=top_k)
        if mode == "word":
            return self.search_words(query, top_k=top_k)
        if mode == "sentence":
            return self.search_sentences(query, top_k=top_k)
        raise ValueError(f"Unsupported search mode: {mode}")

    def to_frontend_payload(self, title_en_map: dict[str, str] | None = None) -> dict[str, Any]:
        """Export structured sections + paragraph/sentence counts for frontend UI."""
        title_en_map = title_en_map or {}
        sections_out = []
        for doc in self.sections.values():
            sections_out.append(
                {
                    "section_id": doc.section_id,
                    "title": doc.title,
                    "title_en": title_en_map.get(doc.section_id, ""),
                    "page_start": doc.page_start,
                    "page_end": doc.page_end,
                    "text": doc.text,
                    "paragraphs": [
                        {
                            "paragraph_id": p.paragraph_id,
                            "paragraph_index": p.paragraph_index,
                            "numbered_label": p.numbered_label,
                            "text": p.text,
                            "sentences": [
                                {
                                    "sentence_id": s.sentence_id,
                                    "global_index": s.global_index,
                                    "text": s.text,
                                }
                                for s in p.sentences
                            ],
                        }
                        for p in doc.paragraphs
                    ],
                }
            )
        return {
            "source_document": "Buku-Panduan-S1-Teknik-Informatika-v2024.pdf",
            "total_sections": len(sections_out),
            "total_paragraphs": len(self.paragraphs),
            "total_sentences": len(self.sentences),
            "total_unique_words": len(self.word_index),
            "sections": sections_out,
        }


def hit_to_dict(hit: EvidenceHit) -> dict[str, Any]:
    """Serialize an EvidenceHit dataclass to plain dictionary."""
    return asdict(hit)
