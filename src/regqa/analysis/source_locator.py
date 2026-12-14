"""Source locator: map English evidence to Bab / Halaman / Baris in the Indonesian PDF.

Owner: Member D (Week 4 — source attribution for answers, chat Sources panel, E5 report).

Why this module exists
----------------------
Models read the frozen **English** corpus (``data/source_en/corpus.json``), but a
student checks the answer against the **official Indonesian PDF**
(``data/source_id/Buku-Panduan-S1-Teknik-Informatika-v2024.pdf``).  This module
turns any English span (a cited passage, a sentence, a claim) into a precise,
human-checkable reference::

    Bab 9 (Tugas Akhir) > §9.3 Bentuk Tugas Akhir (TA) > P6 · S9
    Halaman PDF 71 (nomor cetak 64) · baris 18-19

Definitions (documented in docs/MEMBER_D_WEEK4_REPORT.md):

* **Bab** = the top-level number of the section ID (``9.3`` -> Bab 9).
* **Halaman PDF** = physical PDF page (contract from CONTRACT_CHANGES 2026-11-22);
  **nomor cetak** = the printed footer number (physical page - 7 in the 2024 edition).
* **Baris** = the n-th non-empty text line on that physical page, counted from the top
  in reading order (``page.get_text("text", sort=True)``), footer number excluded.
  This is the same line extraction Member B's ``parse_pdf`` uses to build the corpus.
* **P# / S#** = paragraph / sentence IDs from ``evaluation/evidence_search.py`` so the
  locator agrees with the frontend document index.

Alignment method (EN line -> ID line)
-------------------------------------
1. **Line-aligned sections** (30 of 50): the translation kept every PDF line, so EN
   line *i* is ID line *i* (``method = "line_aligned"``, confidence ``tinggi``).
2. **Reflowed sections**: blank-line blocks are aligned when the block counts match,
   then the character fraction inside the block is mapped to the ID block
   (``method = "paragraph_proportional"``), otherwise across the whole section
   (``method = "section_proportional"``).  The estimate is refined with numeric/code
   anchors (``60``, ``IN281``, ``2.0``, URLs) in a +-3 line window.  Confidence is
   ``sedang`` with an anchor hit and ``perkiraan`` without one.
"""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import asdict, dataclass, field
from functools import lru_cache
from pathlib import Path
from textwrap import dedent
from typing import Any

from regqa.evaluation.evidence_search import (
    split_into_paragraphs,
    split_into_sentences,
    tokenize_words,
)

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_PDF = PROJECT_ROOT / "data" / "source_id" / "Buku-Panduan-S1-Teknik-Informatika-v2024.pdf"
DEFAULT_EN_CORPUS = PROJECT_ROOT / "data" / "source_en" / "corpus.json"

ANCHOR_RE = re.compile(
    r"https?://\S+|[\w.+-]+@[\w-]+\.[\w.]+|\b[A-Z]{2,}\d{2,}\b|\b\d+(?:[.,]\d+)?\b"
)
_WS_RE = re.compile(r"\s+")


# ---------------------------------------------------------------------------
#  Data structures
# ---------------------------------------------------------------------------


@dataclass
class PdfLine:
    """One line of a section in the Indonesian PDF."""

    page: int  # physical PDF page (1-indexed)
    printed_page: int  # footer number printed on the page
    line_on_page: int  # n-th non-empty line on the page (1-indexed); 0 for blank rows
    text: str


@dataclass
class SectionLines:
    """Indonesian and English line views of one numbered section."""

    section_id: str
    title_id: str
    title_en: str
    page_start: int
    page_end: int
    id_lines: list[PdfLine]
    en_lines: list[str]
    line_aligned: bool
    first_body_page: int = 8  # physical page printed as "1"

    def printed(self, page: int) -> int:
        return page - self.first_body_page + 1


@dataclass
class SourceLocation:
    """Human-checkable reference for one English span."""

    section_id: str
    chapter: str  # "9"
    chapter_title_id: str
    chapter_title_en: str
    section_title_id: str
    section_title_en: str
    paragraph_id: str | None
    sentence_id: str | None
    page: int
    printed_page: int
    line_start: int
    line_end: int
    page_end: int
    line_end_page: int  # alias kept for readability: page of line_end
    method: str
    confidence: str  # tinggi | sedang | perkiraan
    id_excerpt: str
    en_excerpt: str
    anchors_matched: list[str] = field(default_factory=list)

    @property
    def label(self) -> str:
        """Compact Indonesian label used in reports and the UI."""
        lines = (
            f"baris {self.line_start}"
            if self.page == self.page_end and self.line_start == self.line_end
            else (
                f"baris {self.line_start}-{self.line_end}"
                if self.page == self.page_end
                else f"baris {self.line_start} s.d. hal. {self.page_end} baris {self.line_end}"
            )
        )
        ps = " · ".join(x for x in (self.paragraph_id, self.sentence_id) if x)
        return (
            f"Bab {self.chapter} > §{self.section_id}"
            + (f" {ps}" if ps else "")
            + f" · Hal. {self.page} (cetak {self.printed_page}) · {lines}"
        )

    def to_dict(self) -> dict[str, Any]:
        out = asdict(self)
        out["label"] = self.label
        return out


# ---------------------------------------------------------------------------
#  PDF line index (mirrors regqa.ingest.parse_pdf, keeps page/line numbers)
# ---------------------------------------------------------------------------


def _normalize_heading(text: str) -> str:
    from regqa.ingest.structure import normalize_heading

    return normalize_heading(text)


def build_pdf_sections(pdf_path: Path = DEFAULT_PDF) -> dict[str, dict[str, Any]]:
    """Return ``{section_id: {title, rows:[(page, raw_line)], page_start}}`` from the PDF.

    Uses the same bookmark-driven heading detection as Member B's ``parse_pdf`` so
    section boundaries are identical to the frozen corpus.
    """
    import pymupdf  # heavy import, local on purpose

    from regqa.ingest.structure import numbered_headings

    rows: list[tuple[int, str]] = []
    starts: list[tuple[int, Any]] = []
    with pymupdf.open(pdf_path) as pdf:
        headings = numbered_headings(pdf.get_toc(), len(pdf))
        first_page = headings[0].page
        by_page: dict[int, list[Any]] = {}
        for heading in headings:
            by_page.setdefault(heading.page, []).append(heading)
        for page_number in range(first_page, len(pdf) + 1):
            lines = pdf[page_number - 1].get_text("text", sort=True).rstrip().splitlines()
            footer = str(page_number - first_page + 1)
            if len(lines) > 1 and not lines[-2].strip() and lines[-1].strip() == footer:
                lines.pop()
            normalized = [_normalize_heading(line).casefold() for line in lines]
            for heading in by_page.get(page_number, []):
                wanted = {
                    f"{heading.section_id} {heading.title}".casefold(),
                    f"{heading.section_id}. {heading.title}".casefold(),
                }
                matches = [i for i, line in enumerate(normalized) if line in wanted]
                if len(matches) != 1:
                    raise ValueError(
                        f"Heading {heading.section_id} not unique on page {page_number}"
                    )
                starts.append((len(rows) + matches[0], heading))
            rows.extend((page_number, line.rstrip()) for line in lines)

    # Line-on-page numbering: count non-empty rows per page, top to bottom.
    line_no: list[int] = []
    counters: dict[int, int] = {}
    for page, text in rows:
        if text.strip():
            counters[page] = counters.get(page, 0) + 1
            line_no.append(counters[page])
        else:
            line_no.append(0)

    out: dict[str, dict[str, Any]] = {}
    ends = [s for s, _ in starts[1:]] + [len(rows)]
    for (start, heading), end in zip(starts, ends, strict=True):
        content_idx = list(range(start + 1, end))
        out[heading.section_id] = {
            "title": heading.title,
            "page_start": heading.page,
            "heading_line": line_no[start],
            "rows": [(rows[i][0], line_no[i], rows[i][1]) for i in content_idx],
            "first_page": first_page,
        }
    return out


def _strip_like_corpus(rows: list[tuple[int, int, str]]) -> list[tuple[int, int, str]]:
    """Apply the corpus' ``dedent(...).strip()`` to rows while keeping page/line metadata."""
    text = dedent("\n".join(r[2] for r in rows))
    lines = text.split("\n")
    # strip(): drop leading/trailing blank lines (and outer whitespace)
    lo, hi = 0, len(lines)
    while lo < hi and not lines[lo].strip():
        lo += 1
    while hi > lo and not lines[hi - 1].strip():
        hi -= 1
    return [(rows[i][0], rows[i][1], lines[i]) for i in range(lo, hi)]


@lru_cache(maxsize=2)
def load_section_lines(
    pdf_path: str = str(DEFAULT_PDF), en_corpus_path: str = str(DEFAULT_EN_CORPUS)
) -> dict[str, SectionLines]:
    """Build the bilingual line views for every section (cached)."""
    pdf_sections = build_pdf_sections(Path(pdf_path))
    en = json.loads(Path(en_corpus_path).read_text(encoding="utf-8"))
    first_page = next(iter(pdf_sections.values()))["first_page"] if pdf_sections else 1
    out: dict[str, SectionLines] = {}
    for sec in en["sections"]:
        sid = str(sec["section_id"])
        pdf_sec = pdf_sections.get(sid)
        if pdf_sec is None:
            continue
        stripped = _strip_like_corpus(pdf_sec["rows"])
        id_lines = [
            PdfLine(page=p, printed_page=p - first_page + 1, line_on_page=ln, text=t)
            for p, ln, t in stripped
        ]
        en_lines = str(sec.get("text", "")).split("\n") if sec.get("text") else []
        out[sid] = SectionLines(
            section_id=sid,
            title_id=pdf_sec["title"],
            title_en=str(sec.get("title", "")),
            page_start=int(sec.get("page_start", pdf_sec["page_start"])),
            page_end=int(sec.get("page_end", pdf_sec["page_start"])),
            id_lines=id_lines,
            en_lines=en_lines,
            line_aligned=bool(en_lines) and len(en_lines) == len(id_lines),
            first_body_page=first_page,
        )
    return out


# ---------------------------------------------------------------------------
#  English span -> EN line range
# ---------------------------------------------------------------------------


def _flatten(lines: list[str]) -> tuple[str, list[int]]:
    """Join lines with single spaces, collapse whitespace runs, and map chars -> line."""
    buf: list[str] = []
    owner: list[int] = []
    for idx, line in enumerate(lines):
        clean = line.strip()
        if not clean:
            continue
        if buf:
            buf.append(" ")
            owner.append(idx)
        prev_space = False
        for ch in clean:
            if ch.isspace():
                if prev_space:
                    continue
                buf.append(" ")
                prev_space = True
            else:
                buf.append(ch)
                prev_space = False
            owner.append(idx)
    return "".join(buf), owner


def _norm(text: str) -> str:
    return _WS_RE.sub(" ", text).strip().casefold()


def find_en_char_range(en_lines: list[str], span: str) -> tuple[int, int] | None:
    """Find the (start, end) char offsets of ``span`` in the flattened EN section text."""
    flat, _owner = _flatten(en_lines)
    if not flat or not span.strip():
        return None
    hay = flat.casefold()
    needle = _norm(span)
    pos = hay.find(needle)
    if pos < 0:
        head = needle[:60]
        pos = hay.find(head) if len(head) >= 20 else -1
        if pos < 0:
            return None
        needle = head
    return pos, min(pos + len(needle) - 1, len(flat) - 1)


def find_en_line_range(en_lines: list[str], span: str) -> tuple[int, int] | None:
    """Find the (first, last) EN line indices that contain ``span`` (whitespace-insensitive)."""
    rng = find_en_char_range(en_lines, span)
    if rng is None:
        return None
    _flat, owner = _flatten(en_lines)
    return owner[rng[0]], owner[rng[1]]


# ---------------------------------------------------------------------------
#  EN char range -> ID line range
# ---------------------------------------------------------------------------


def _blocks(lines: list[str]) -> list[tuple[int, int]]:
    """Blank-line separated blocks as (first, last) line indices."""
    out: list[tuple[int, int]] = []
    start = None
    for i, line in enumerate(lines):
        if line.strip():
            if start is None:
                start = i
        elif start is not None:
            out.append((start, i - 1))
            start = None
    if start is not None:
        out.append((start, len(lines) - 1))
    return out


def _char_span_of_lines(owner: list[int], lo: int, hi: int) -> tuple[int, int]:
    idx = [i for i, o in enumerate(owner) if lo <= o <= hi]
    return (idx[0], idx[-1]) if idx else (0, 0)


def _anchors(text: str) -> set[str]:
    return {a.rstrip(".,").casefold() for a in ANCHOR_RE.findall(text) if len(a) > 0}


def map_en_to_id_lines(
    sec: SectionLines, c_start: int, c_end: int, span: str
) -> tuple[int, int, str, list[str]]:
    """Map an EN char range to an ID line range. Returns (first, last, method, anchors)."""
    id_texts = [ln.text for ln in sec.id_lines]
    _ef, en_owner = _flatten(sec.en_lines)
    id_flat, id_owner = _flatten(id_texts)
    en_first, en_last = en_owner[c_start], en_owner[c_end]
    if sec.line_aligned:
        first, last = en_first, en_last
        method = "line_aligned"
    else:
        en_blocks, id_blocks = _blocks(sec.en_lines), _blocks(id_texts)
        if en_blocks and len(en_blocks) == len(id_blocks):
            method = "paragraph_proportional"

            def to_id(c: int) -> int:
                b = next(k for k, (lo, hi) in enumerate(en_blocks) if lo <= en_owner[c] <= hi)
                e0, e1 = _char_span_of_lines(en_owner, *en_blocks[b])
                i0, i1 = _char_span_of_lines(id_owner, *id_blocks[b])
                frac = (c - e0) / max(1, e1 - e0)
                return id_owner[min(i1, i0 + int(round(frac * (i1 - i0))))]
        else:
            method = "section_proportional"

            def to_id(c: int) -> int:
                frac = c / max(1, len(en_owner) - 1)
                return id_owner[min(len(id_owner) - 1, int(round(frac * (len(id_owner) - 1))))]

        first, last = to_id(c_start), to_id(c_end)
        last = max(first, last)

    # Anchor refinement: shift the window to the lines that contain the span's numbers/codes.
    wanted = _anchors(span)
    matched: list[str] = []
    if wanted:

        def hits(lo: int, hi: int) -> set[str]:
            got: set[str] = set()
            for i in range(lo, hi + 1):
                got |= _anchors(id_texts[i])
            return got & wanted

        current = hits(first, last)
        matched = sorted(current)
        if method != "line_aligned" and len(current) < len(wanted):
            width = last - first
            best = (len(current), 0, first)
            for shift in range(-3, 4):
                lo, hi = first + shift, last + shift
                if shift == 0 or lo < 0 or hi >= len(id_texts):
                    continue
                cand = (len(hits(lo, hi)), -abs(shift), lo)
                if cand[0] > best[0] or (
                    cand[0] == best[0] and cand[0] > len(current) and cand[1] > best[1]
                ):
                    best = cand
            if best[2] != first:
                first, last = best[2], best[2] + width
                matched = sorted(hits(first, last))
    while first < last and not id_texts[first].strip():
        first += 1
    while last > first and not id_texts[last].strip():
        last -= 1
    return first, last, method, matched


# ---------------------------------------------------------------------------
#  Public API
# ---------------------------------------------------------------------------


def _paragraph_sentence_ids(section_text: str, span: str) -> tuple[str | None, str | None]:
    """Return evidence_search-compatible (P#, S#) for the sentence containing ``span``."""
    needle = _norm(span)[:80]
    s_global = 0
    for p_idx, (_label, p_text) in enumerate(split_into_paragraphs("", section_text), start=1):
        sentences = split_into_sentences(p_text)
        for s in sentences:
            s_global += 1
            if needle and (needle in _norm(s) or _norm(s) in needle):
                return f"P{p_idx}", f"S{s_global}"
    return None, None


def chapter_of(section_id: str) -> str:
    return section_id.split(".")[0]


def locate_span(
    section_id: str, span: str, sections: dict[str, SectionLines] | None = None
) -> SourceLocation | None:
    """Locate an English span inside ``section_id``; ``None`` if the span is not in that section."""
    sections = sections or load_section_lines()
    sec = sections.get(str(section_id))
    if sec is None or not sec.en_lines:
        return None
    rng = find_en_char_range(sec.en_lines, span)
    if rng is None:
        return None
    first, last, method, matched = map_en_to_id_lines(sec, rng[0], rng[1], span)
    l1, l2 = sec.id_lines[first], sec.id_lines[last]
    chap = chapter_of(sec.section_id)
    chap_sec = sections.get(chap)
    p_id, s_id = _paragraph_sentence_ids("\n".join(sec.en_lines), span)
    if method == "line_aligned":
        confidence = "tinggi"
    elif matched:
        confidence = "sedang"
    else:
        confidence = "perkiraan"
    return SourceLocation(
        section_id=sec.section_id,
        chapter=chap,
        chapter_title_id=chap_sec.title_id if chap_sec else "",
        chapter_title_en=chap_sec.title_en if chap_sec else "",
        section_title_id=sec.title_id,
        section_title_en=sec.title_en,
        paragraph_id=p_id,
        sentence_id=s_id,
        page=l1.page,
        printed_page=l1.printed_page,
        line_start=l1.line_on_page,
        line_end=l2.line_on_page,
        page_end=l2.page,
        line_end_page=l2.page,
        method=method,
        confidence=confidence,
        id_excerpt=" ".join(
            sec.id_lines[i].text.strip()
            for i in range(first, last + 1)
            if sec.id_lines[i].text.strip()
        ),
        en_excerpt=_WS_RE.sub(" ", span).strip(),
        anchors_matched=matched,
    )


# ---------------------------------------------------------------------------
#  Evidence sentence selection for an answer
# ---------------------------------------------------------------------------

CHUNK_HEADER_RE = re.compile(r"^\[Chapter [^\]]*\]\s*[^\n]*\n?")


def chunk_body(chunk_text: str) -> str:
    """Drop the ``[Chapter X > Article N] Title`` header that the chunker prepends."""
    return CHUNK_HEADER_RE.sub("", chunk_text, count=1)


def _sentences_of(text: str) -> list[str]:
    out: list[str] = []
    for _label, p_text in split_into_paragraphs("", text):
        out.extend(split_into_sentences(p_text))
    return out


def best_evidence_sentences(
    claim: str, chunk_text: str, *, top_n: int = 1, key_facts: list[list[str]] | None = None
) -> list[tuple[str, float]]:
    """Rank sentences of a chunk by lexical support for ``claim`` (anchor-weighted).

    Score = 3 x shared numbers/codes + shared content words (+2 per matched key-fact
    variant).  Deterministic and explainable; NLI is reported separately.
    """
    claim_words = set(tokenize_words(claim, drop_stopwords=True))
    claim_anchors = _anchors(claim)
    scored: list[tuple[str, float]] = []
    for sent in _sentences_of(chunk_body(chunk_text)):
        s_words = set(tokenize_words(sent, drop_stopwords=True))
        score = len(claim_words & s_words) + 3 * len(claim_anchors & _anchors(sent))
        if key_facts:
            low = sent.casefold()
            score += 2 * sum(any(v.casefold() in low for v in variants) for variants in key_facts)
        if score > 0:
            scored.append((sent, float(score)))
    scored.sort(key=lambda x: -x[1])
    return scored[:top_n]


def corpus_fingerprint(en_corpus_path: Path = DEFAULT_EN_CORPUS) -> str:
    return hashlib.sha256(en_corpus_path.read_bytes()).hexdigest()[:12]


def export_frontend_locator(
    out_path: Path, sections: dict[str, SectionLines] | None = None
) -> dict[str, Any]:
    """Write a compact locator for the frontend: per section, per EN sentence -> PDF lines."""
    sections = sections or load_section_lines()
    payload: dict[str, Any] = {"generated_from": corpus_fingerprint(), "sections": {}}
    for sid, sec in sections.items():
        chap = chapter_of(sid)
        chap_sec = sections.get(chap)
        sent_rows = []
        s_global = 0
        text = "\n".join(sec.en_lines)
        for p_idx, (_label, p_text) in enumerate(split_into_paragraphs(sid, text), start=1):
            for s in split_into_sentences(p_text):
                s_global += 1
                loc = locate_span(sid, s, sections)
                if loc is None:
                    continue
                sent_rows.append(
                    {
                        "p": f"P{p_idx}",
                        "s": f"S{s_global}",
                        "en": s,
                        "page": loc.page,
                        "printed": loc.printed_page,
                        "l1": loc.line_start,
                        "l2": loc.line_end,
                        "page2": loc.page_end,
                        "id": loc.id_excerpt,
                        "conf": loc.confidence,
                    }
                )
        payload["sections"][sid] = {
            "chapter": chap,
            "chapterTitleId": chap_sec.title_id if chap_sec else "",
            "chapterTitleEn": chap_sec.title_en if chap_sec else "",
            "titleId": sec.title_id,
            "titleEn": sec.title_en,
            "pageStart": sec.page_start,
            "pageEnd": sec.page_end,
            "printedStart": sec.printed(sec.page_start),
            "printedEnd": sec.printed(sec.page_end),
            "lineAligned": sec.line_aligned,
            "sentences": sent_rows,
        }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    return payload
