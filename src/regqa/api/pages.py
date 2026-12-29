"""The real handbook pages: small sheets, readable pages and the place of a sentence on a page.

Pages are drawn from the PDF whose checksum is stored with the corpus, so a highlight can never
land on another edition. Images are cached in .tmp/pages and rebuilt when missing.
"""

from __future__ import annotations

import io
import os
import re
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from threading import Lock
from typing import Any

import numpy as np
import pymupdf
import yaml
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from PIL import Image, ImageFilter
from pydantic import BaseModel, Field

from regqa.ingest.add_document import load_documents
from regqa.ingest.artifacts import read_corpus, sha256
from regqa.retrieval import live

router = APIRouter(prefix="/api", tags=["Handbook pages"])

HANDBOOK_ID = "TI"
HANDBOOK_NAME = "Buku Panduan S1 Teknik Informatika 2024"
PDF_FOLDERS = (Path("data/source_id"), Path(".tmp/sources"))
NOTES = Path(".tmp/documents")
CACHE = Path(".tmp/pages")
SHEET_COLUMNS, SHEET_CELL = 10, (240, 340)
PAGE_WIDTH = 1500
LIST_ITEM = re.compile(r"^(?:[a-z]|\d{1,2})[.)]$|^[•●▪\-–]$")

Box = tuple[float, float, float, float]
# PyMuPDF must not be used from two threads at once.
_draw = Lock()


@dataclass(frozen=True)
class Unit:
    """One sentence or list item, with its boxes as fractions of the page."""

    page: int
    text: str
    boxes: tuple[Box, ...]


@dataclass
class Book:
    id: str
    name: str
    path: Path
    digest: str
    sections: dict[str, dict[str, Any]]
    private: frozenset[int] = frozenset()
    sizes: list[tuple[float, float]] = field(default_factory=list)
    titles: list[str] = field(default_factory=list)
    words: dict[str, list[int]] = field(default_factory=dict)
    units: dict[int, list[Unit]] = field(default_factory=dict)
    offset: int = 0


class BookInfo(BaseModel):
    id: str
    name: str
    sizes: list[tuple[float, float]]
    titles: list[str] = Field(description="Section title per page, empty for the cover")
    words: dict[str, list[int]] = Field(description="Page numbers for each word")
    sections: dict[str, tuple[int, int]] = Field(description="First and last page per section")
    page_offset: int = Field(description="PDF page minus the number printed on the paper")


class PagesResponse(BaseModel):
    sheet_columns: int
    sheet_cell: tuple[int, int]
    books: list[BookInfo]


class LocateRequest(BaseModel):
    section_id: str = Field(max_length=40)
    text: str = Field(max_length=20_000, description="The passage the answer is based on")
    query: str = Field(max_length=4000, description="The answer sentence, or the question")


class LocateResponse(BaseModel):
    book: str
    page: int
    boxes: list[Box]


def line_boxes(words: Sequence[Sequence[Any]], width: float, height: float) -> tuple[Box, ...]:
    lines: list[list[float]] = []
    for x0, y0, x1, y1, *_ in words:
        if lines and abs((lines[-1][1] + lines[-1][3]) - (y0 + y1)) < (y1 - y0):
            last = lines[-1]
            last[:] = [min(last[0], x0), min(last[1], y0), max(last[2], x1), max(last[3], y1)]
        else:
            lines.append([x0, y0, x1, y1])
    return tuple(
        (round(a / width, 4), round(b / height, 4), round(c / width, 4), round(d / height, 4))
        for a, b, c, d in lines
    )


def split_units(words: Sequence[Sequence[Any]], page: int, size: tuple[float, float]) -> list[Unit]:
    """Split the words of a page into sentences and list items."""
    groups: list[list[Sequence[Any]]] = [[]]
    previous: Sequence[Any] | None = None
    for word in words:
        new_line = previous is None or word[5:7] != previous[5:7]
        text = str(word[4])
        if previous is not None and (
            re.search(r"[.;?!]$", str(previous[4])) and not LIST_ITEM.match(str(previous[4]))
            and (text[:1].isupper() or new_line and not text[:1].isdigit())  # keeps "Rp. 100.000"
            or new_line and LIST_ITEM.match(text)
            or word[5] != previous[5] and re.search(r"[.;:?!]$", str(previous[4]))
            # Tables and headings have no full stop: start again at the next block.
            or word[5] != previous[5] and len(groups[-1]) >= 12 and not text[:1].islower()
        ):
            groups.append([])
        groups[-1].append(word)
        previous = word
    return [
        Unit(page, " ".join(str(w[4]) for w in group), line_boxes(group, *size))
        for group in groups
        if len(group) >= 3
    ]


def printed_offsets(page: pymupdf.Page, number: int) -> set[int]:
    """Candidates for "PDF page minus printed number", from the top and bottom of the page."""
    words = sorted(page.get_text("words"), key=lambda w: (w[1], w[0]))
    return {number - int(w[4]) for w in words[:3] + words[-3:] if re.fullmatch(r"\d{1,3}", w[4])}


def printed_page(section_id: str, page: int) -> int:
    """The number a reader sees on the paper, or the PDF page if the book prints none."""
    book = next((b for b in get_books().values() if section_id in b.sections), None)
    return page - book.offset if book and page > book.offset else page


def read_book(
    id_: str, name: str, digest: str, sections: Sequence[Any], private: Sequence[int], path: Path
) -> Book:
    book = Book(id_, name, path, digest, {s["section_id"]: s for s in sections}, frozenset(private))
    first = min(s["page_start"] for s in sections)
    with _draw, pymupdf.open(path) as pdf:
        book.titles = [""] * len(pdf)
        offsets: Counter[int] = Counter()
        for section in sections:
            for page in range(section["page_start"], section["page_end"] + 1):
                if page == section["page_start"] or not book.titles[page - 1]:
                    book.titles[page - 1] = section["title"]
        for number, page in enumerate(pdf, 1):
            size = (page.rect.width, page.rect.height)
            offsets.update(printed_offsets(page, number))
            book.sizes.append((round(size[0], 1), round(size[1], 1)))
            if number < first or number in book.private:
                continue
            words = page.get_text("words")
            book.units[number] = split_units(words, number, size)
            for word in sorted(set(live.keywords(" ".join(w[4] for w in words)))):
                if len(word) > 1:
                    book.words.setdefault(word, []).append(number)
        offset, votes = max(offsets.items(), key=lambda item: item[1], default=(0, 0))
        book.offset = offset if votes > len(pdf) / 2 else 0
    return book


def private_pages(document: str) -> list[int]:
    notes = NOTES / f"{document}.notes.yaml"
    if not notes.is_file():
        return []
    return (yaml.safe_load(notes.read_text(encoding="utf-8")) or {}).get("private_pages", [])


@lru_cache(maxsize=1)
def get_books() -> dict[str, Book]:
    pdfs = {
        sha256(p.read_bytes()): p
        for folder in PDF_FOLDERS if folder.is_dir()
        for p in sorted(folder.rglob("*.pdf"))
    }
    corpus = read_corpus(live.CORPORA["id"].read_bytes(), language="id")
    sources = [(HANDBOOK_ID, HANDBOOK_NAME, corpus["source_sha256"], corpus["sections"], [])]
    sources += [
        (d["document"], d["name"], d["source_sha256"], d["sections"], private_pages(d["document"]))
        for d in load_documents()
    ]
    # A document whose PDF is not on this computer still answers questions, without its pages.
    return {s[0]: read_book(*s, pdfs[s[2]]) for s in sources if s[2] in pdfs}


def bigrams(text: str) -> set[tuple[str, str]]:
    words = live.WORD.findall(text.casefold())
    return set(zip(words, words[1:], strict=False))


def candidates(book: Book, section: dict[str, Any], passage: str) -> list[Unit]:
    """Units that belong to the passage. English passages fall back to the Indonesian section."""
    pages = range(section["page_start"], section["page_end"] + 1)
    units = [u for page in pages for u in book.units.get(page, [])]
    for text in (passage, section["text"]):
        known = bigrams(text)
        found = [u for u in units if (own := bigrams(u.text)) and len(own & known) >= len(own) / 2]
        if found:
            return found
    return units


def best_unit(units: list[Unit], query: str) -> Unit:
    """The unit closest to the sentence in meaning, with a small bonus for shared words."""
    wanted = set(live.keywords(query))
    shared = np.array([
        len(wanted & set(live.keywords(u.text))) / max(len(wanted), 1) for u in units
    ])
    retriever = live.get_retriever()
    if retriever.encoder is None:
        return units[int(np.argmax(shared))]
    order = np.argsort(-shared, kind="stable")[:40]  # bounds the wait on a slow computer
    vectors = retriever._embed([query, *(units[i].text for i in order)])
    scores = vectors[1:] @ vectors[0] + 0.25 * shared[order]
    return units[int(order[int(np.argmax(scores))])]


def draw(book: Book, page: pymupdf.Page, width: float, height: float = 1e9) -> Image.Image:
    scale = min(width / page.rect.width, height / page.rect.height)
    pixmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale))
    image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
    if page.number + 1 in book.private:
        image = image.filter(ImageFilter.GaussianBlur(pixmap.width / 45))
    return image


def cached(book: Book, name: str, make: Any) -> FileResponse:
    hidden = "-".join(map(str, sorted(book.private)))
    path = CACHE / sha256(f"{book.digest}|{hidden}".encode())[:12] / f"{name}.webp"
    if not path.is_file():
        with _draw:
            if not path.is_file():
                data = io.BytesIO()
                make().save(data, "WEBP", quality=80, method=2)
                path.parent.mkdir(parents=True, exist_ok=True)
                staged = path.with_suffix(f".{os.getpid()}.tmp")
                staged.write_bytes(data.getvalue())
                staged.replace(path)
    return FileResponse(
        path, media_type="image/webp", headers={"Cache-Control": "private, max-age=86400"}
    )


def find_book(book_id: str) -> Book:
    if book := get_books().get(book_id):
        return book
    raise HTTPException(404, "Buku ini tidak tersedia.")


@router.get("/pages", response_model=PagesResponse)
def list_pages() -> PagesResponse:
    """Every available page, with the words that let the desk light up while someone types."""
    return PagesResponse(
        sheet_columns=SHEET_COLUMNS,
        sheet_cell=SHEET_CELL,
        books=[
            BookInfo(
                id=b.id, name=b.name, sizes=b.sizes, titles=b.titles, words=b.words,
                sections={k: (s["page_start"], s["page_end"]) for k, s in b.sections.items()},
                page_offset=b.offset,
            )
            for b in get_books().values()
        ],
    )


@router.get("/pages/{book_id}/sheet", response_class=FileResponse)
def page_sheet(book_id: str) -> FileResponse:
    """All pages of one book, small, in a single image."""
    book = find_book(book_id)

    def make() -> Image.Image:
        cell_w, cell_h = SHEET_CELL
        rows = -(-len(book.sizes) // SHEET_COLUMNS)
        sheet = Image.new("RGB", (cell_w * SHEET_COLUMNS, cell_h * rows), "white")
        with pymupdf.open(book.path) as pdf:
            for i, page in enumerate(pdf):
                corner = (i % SHEET_COLUMNS * cell_w, i // SHEET_COLUMNS * cell_h)
                sheet.paste(draw(book, page, cell_w, cell_h), corner)
        return sheet

    return cached(book, "sheet", make)


@router.get("/pages/{book_id}/{number}", response_class=FileResponse)
def page_image(book_id: str, number: int) -> FileResponse:
    """One page, large enough to read."""
    book = find_book(book_id)
    if not 1 <= number <= len(book.sizes):
        raise HTTPException(404, "Halaman ini tidak ada.")

    def make() -> Image.Image:
        with pymupdf.open(book.path) as pdf:
            return draw(book, pdf[number - 1], PAGE_WIDTH)

    return cached(book, f"page-{number}", make)


@router.post("/locate", response_model=LocateResponse)
def locate(request: LocateRequest) -> LocateResponse:
    """Find the sentence on the real page that supports an answer sentence."""
    for book in get_books().values():
        if section := book.sections.get(request.section_id):
            units = candidates(book, section, request.text)
            if not units or not request.query.strip():
                return LocateResponse(book=book.id, page=section["page_start"], boxes=[])
            unit = best_unit(units, request.query)
            return LocateResponse(book=book.id, page=unit.page, boxes=list(unit.boxes))
    raise HTTPException(404, "Pasal ini tidak punya halaman yang bisa dibuka.")
