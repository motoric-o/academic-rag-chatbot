"""Add a text PDF to the live chat. The frozen experiment corpus is never touched.

python -m regqa.ingest.add_document FILE.pdf --id FTRC --name "Buku Panduan FTRC 2025"
    [--year 2025] [--first-page 8] [--notes notes.yaml] [--replace]

Sections start at bold numbered headings ("1.8 Penghentian Studi") or "Bagian 2". A document
without them gets one section per page. Pictures are not read, and table cells can end up next to
the wrong label. The command lists the pages with either. --notes supplies a checked transcription:
"tables" replaces the tables of a section and "whole" replaces its full text. Both map a section
ID to text.
"""

import argparse
import json
import re
from pathlib import Path
from typing import NamedTuple, cast

import pymupdf
import yaml

from regqa.ingest.artifacts import read_corpus, sha256
from regqa.ingest.structure import Corpus, Section, normalize_heading

DOCUMENTS = Path(".tmp/documents")
DOCUMENT_ID = re.compile(r"[A-Z][A-Z0-9]{1,11}")
PART = re.compile(r"(?:Bagian|Bab|BAB)\s+(\d+)")
NUMBERED = re.compile(r"(\d+(?:\.\d+)+)\.?\s+(\S.*)")


Notes = dict[str, dict[str, str]]


class Document(Corpus):
    document: str
    name: str
    year: int | None
    private_pages: list[int]


class Line(NamedTuple):
    page: int
    text: str
    bold: bool
    table: bool = False


def page_lines(page: pymupdf.Page, number: int) -> list[Line]:
    items: list[tuple[float, float, str, bool, bool]] = []
    boxes = [pymupdf.Rect(table.bbox) for table in page.find_tables().tables]
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            spans = [span for span in line["spans"] if span["text"].strip()]
            x0, y0, x1, y1 = line["bbox"]
            middle = pymupdf.Point((x0 + x1) / 2, (y0 + y1) / 2)
            if spans:
                text = "".join(span["text"] for span in line["spans"])
                bold = all(span["flags"] & 16 for span in spans)
                items.append((y1, x0, text, bold, any(middle in box for box in boxes)))

    # Justified text is stored in pieces. Pieces on the same baseline form one line.
    rows: list[list[tuple[float, float, str, bool, bool]]] = []
    for item in sorted(items):
        if rows and item[0] - rows[-1][0][0] < 3:
            rows[-1].append(item)
        else:
            rows.append([item])
    lines = [
        Line(
            number,
            normalize_heading(" ".join(piece[2] for piece in sorted(row, key=lambda i: i[1]))),
            all(piece[3] for piece in row),
            any(piece[4] for piece in row),
        )
        for row in rows
    ]
    lines = [line for line in lines if line.text]
    if lines and lines[-1].text.isdigit():  # printed page number
        lines.pop()
    return lines


def make_sections(document: str, lines: list[Line], notes: Notes) -> list[Section]:
    sections: list[Section] = []
    used: dict[str, int] = {}
    body: list[Line] = []

    def close() -> None:
        if sections:
            section_id = sections[-1]["section_id"]
            whole = notes.get("whole", {}).get(section_id)
            note = notes.get("tables", {}).get(section_id, "").strip()
            text = "\n".join(line.text for line in body if not (note and line.table))
            sections[-1]["text"] = (whole or f"{text}\n\n{note}").strip()
            sections[-1]["page_end"] = body[-1].page if body else sections[-1]["page_start"]
        body.clear()

    def begin(number: str, title: str, page: int) -> None:
        close()
        used[number] = used.get(number, 0) + 1
        # The FTRC book uses 2.6 three times.
        suffix = "" if used[number] == 1 else "abcdefgh"[used[number] - 1]
        sections.append({
            "section_id": f"{document}-{number}{suffix}", "title": title, "text": "",
            "page_start": page, "page_end": page,
        })

    index = 0
    while index < len(lines):
        line = lines[index]
        index += 1
        heading = line.bold and not line.table
        part = PART.fullmatch(line.text) if heading else None
        numbered = NUMBERED.fullmatch(line.text) if heading else None
        if not part and not numbered:
            if not sections:
                begin("0", "Profil", line.page)
            body.append(line)
            continue
        title = [] if part else [numbered[2]]
        while index < len(lines) and len(title) < 3:
            following = lines[index]
            if not following.bold or following.page != line.page or NUMBERED.match(following.text):
                break
            title.append(following.text)
            index += 1
        begin((part or numbered)[1], " ".join(title) or line.text, line.page)
    close()

    if len(sections) >= 3:
        return [section for section in sections if section["text"]]
    pages: dict[int, list[str]] = {}
    for line in lines:
        pages.setdefault(line.page, []).append(line.text)
    return [
        {"section_id": f"{document}-h{page}", "title": texts[0][:80], "text": "\n".join(texts),
         "page_start": page, "page_end": page}
        for page, texts in pages.items()
    ]


def parse_document(
    data: bytes, document: str, name: str, *, year: int | None = None, first_page: int = 1,
    notes: Notes | None = None,
) -> tuple[Document, list[int]]:
    """Return the corpus and the pages with a table or a large picture."""
    if not DOCUMENT_ID.fullmatch(document):
        raise ValueError("--id needs 2 to 12 capital letters or digits, such as FTRC")
    notes = notes or {}
    private = notes.get("private_pages", [])
    if not isinstance(private, list) or not all(type(n) is int and n > 0 for n in private):
        raise ValueError("private_pages needs a list of PDF page numbers")
    lines: list[Line] = []
    check = []
    with pymupdf.open(stream=data, filetype="pdf") as pdf:
        if pdf.needs_pass:
            raise ValueError("The PDF is password-protected")
        for number in range(first_page, len(pdf) + 1):
            page = pdf[number - 1]
            found = page_lines(page, number)
            if number not in private:  # what may be said about them comes from the checked notes
                lines.extend(found)
            size = abs(page.rect)
            pictures = (pymupdf.Rect(image["bbox"]) for image in page.get_image_info())
            if any(line.table for line in found) or any(abs(r) > 0.04 * size for r in pictures):
                check.append(number)
    if not lines:
        raise ValueError("The PDF has no text. A scan needs OCR first")
    sections = make_sections(document, lines, notes)
    parts = [part for key, part in notes.items() if key != "private_pages"]
    named = {section_id for part in parts for section_id in part}
    if unknown := named - {section["section_id"] for section in sections}:
        raise ValueError(f"The notes name unknown sections: {sorted(unknown)}")
    return {
        "language": "id", "source_sha256": sha256(data), "document": document, "name": name,
        "year": year, "private_pages": private, "sections": sections,
    }, check


def load_documents(directory: Path = DOCUMENTS) -> list[Document]:
    documents = []
    for path in sorted(directory.glob("*.json")):
        document = cast(Document, read_corpus(path.read_bytes(), language="id"))
        if not document.get("name", "").strip():
            raise ValueError(f"{path} has no document name")
        # Unknown is not public, for text and pages alike.
        if not isinstance(document.get("private_pages"), list):
            raise ValueError(f"{path} does not say which pages are private. Add it again with "
                             "--replace and --notes")
        documents.append(document)
    return documents


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--id", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--year", type=int)
    parser.add_argument("--first-page", type=int, default=1)
    parser.add_argument("--notes", type=Path)
    parser.add_argument("--replace", action="store_true")
    args = parser.parse_args()

    notes = yaml.safe_load(args.notes.read_text(encoding="utf-8")) if args.notes else None
    if not isinstance((notes or {}).get("private_pages"), list):
        parser.error("--notes must list private_pages. Write private_pages: [] if every page "
                     "may be shown")
    corpus, check = parse_document(
        args.pdf.read_bytes(), args.id, args.name, year=args.year, first_page=args.first_page,
        notes=notes,
    )
    payload = json.dumps(corpus, ensure_ascii=False, indent=2).encode()
    read_corpus(payload, language="id")
    output = DOCUMENTS / f"{args.id}.json"
    if output.exists() and not args.replace:
        parser.error(f"{output} exists. Pass --replace to update it")
    DOCUMENTS.mkdir(parents=True, exist_ok=True)
    output.write_bytes(payload)
    print(f"{output}: {len(corpus['sections'])} sections")
    if check:
        print("Pages with tables or pictures to compare with the PDF:", *check)


if __name__ == "__main__":
    main()
