"""Documents added to the live chat. All text here is a SYNTHETIC_FIXTURE."""

import json
import sys

import pymupdf
import pytest
from fastapi.testclient import TestClient

from regqa.api import chat
from regqa.api.main import app
from regqa.ingest import add_document
from regqa.ingest.add_document import load_documents, parse_document
from regqa.retrieval import live
from regqa.retrieval.live import LiveRetriever

PLAIN, BOLD = "helv", "hebo"


def make_pdf(*pages) -> bytes:
    with pymupdf.open() as pdf:
        for lines in pages:
            page = pdf.new_page()
            for index, (text, font) in enumerate(lines):
                page.insert_text((72, 90 + 20 * index), text, fontname=font, fontsize=11)
        return pdf.tobytes()


BOOK = make_pdf(
    [
        ("Bagian 2", BOLD), ("Informasi Keuangan", BOLD), ("Aturan umum.", PLAIN),
        ("2.6 Cara", BOLD), ("Pembayaran", BOLD), ("Lewat bank contoh.", PLAIN), ("7", PLAIN),
    ],
    [
        ("Lihat pasal 2.1 Kurikulum untuk rincian.", PLAIN),
        ("2.6 Bantuan Keuangan", BOLD), ("Beasiswa zamrud tersedia.", PLAIN), ("8", PLAIN),
    ],
)


def test_sections_follow_bold_headings_and_repeated_numbers_stay_apart():
    document, _ = parse_document(BOOK, "UJI", "Buku Uji")
    found = {s["section_id"]: (s["title"], s["page_start"], s["page_end"])
             for s in document["sections"]}
    assert found == {
        "UJI-2": ("Informasi Keuangan", 1, 1),
        "UJI-2.6": ("Cara Pembayaran", 1, 2),
        "UJI-2.6b": ("Bantuan Keuangan", 2, 2),
    }
    # The printed page number is dropped and a mention inside a sentence is not a heading.
    assert document["sections"][1]["text"] == (
        "Lewat bank contoh.\nLihat pasal 2.1 Kurikulum untuk rincian."
    )


def test_checked_notes_replace_the_text_and_unknown_sections_are_rejected():
    document, _ = parse_document(BOOK, "UJI", "Buku Uji", notes={"whole": {"UJI-2": "Isi baru."}})
    assert document["sections"][0]["text"] == "Isi baru."
    with pytest.raises(ValueError, match="UJI-9"):
        parse_document(BOOK, "UJI", "Buku Uji", notes={"tables": {"UJI-9": "x"}})


def test_table_is_flagged_and_replaced_by_the_note():
    with pymupdf.open(stream=BOOK, filetype="pdf") as pdf:
        page = pdf[1]
        for x in (72, 172, 272):
            page.draw_line((x, 300), (x, 360))
        for y in (300, 330, 360):
            page.draw_line((72, y), (272, y))
        for x, y, text in ((80, 320, "Prodi"), (180, 320, "Biaya"), (80, 350, "TI"),
                           (180, 350, "Rp5")):
            page.insert_text((x, y), text)
        data = pdf.tobytes()
    raw, check = parse_document(data, "UJI", "Buku Uji")
    assert check == [2] and "Prodi Biaya" in raw["sections"][2]["text"]
    fixed, _ = parse_document(data, "UJI", "Buku Uji", notes={"tables": {"UJI-2.6b": "TI: Rp5"}})
    text = fixed["sections"][2]["text"]
    assert "Beasiswa zamrud" in text and "TI: Rp5" in text and "Prodi" not in text


def test_text_on_a_private_page_never_enters_the_corpus():
    document, _ = parse_document(BOOK, "UJI", "Buku Uji", notes={"private_pages": [2]})
    assert document["private_pages"] == [2]
    assert "zamrud" not in str(document["sections"]) and "Aturan umum" in str(document["sections"])
    for wrong in ("2", None, False, 0, "", [0], ["2"]):  # an empty value is unknown, not "none"
        with pytest.raises(ValueError, match="private_pages"):
            parse_document(BOOK, "UJI", "Buku Uji", notes={"private_pages": wrong})


def test_a_document_must_say_which_pages_are_private(tmp_path, monkeypatch, capsys):
    document, _ = parse_document(BOOK, "UJI", "Buku Uji", notes={"private_pages": []})
    stored = tmp_path / "UJI.json"
    stored.write_text(json.dumps(document), encoding="utf-8")
    assert load_documents(tmp_path)[0]["private_pages"] == []
    stored.write_text(json.dumps({**document, "private_pages": None}), encoding="utf-8")
    with pytest.raises(ValueError, match="private"):
        load_documents(tmp_path)
    del document["private_pages"]
    stored.write_text(json.dumps(document), encoding="utf-8")
    with pytest.raises(ValueError, match="private"):
        load_documents(tmp_path)

    (tmp_path / "uji.pdf").write_bytes(BOOK)
    monkeypatch.setattr(add_document, "DOCUMENTS", tmp_path)
    monkeypatch.setattr("sys.argv", ["add", str(tmp_path / "uji.pdf"), "--id", "UJI",
                                     "--name", "Buku Uji", "--replace"])
    with pytest.raises(SystemExit):
        add_document.main()
    (tmp_path / "notes.yaml").write_text("private_pages:\n", encoding="utf-8")
    monkeypatch.setattr("sys.argv", [*sys.argv, "--notes", str(tmp_path / "notes.yaml")])
    with pytest.raises(SystemExit):
        add_document.main()
    assert capsys.readouterr().err.count("must list private_pages") == 2
    assert "private_pages" not in json.loads(stored.read_text(encoding="utf-8"))


def test_document_without_headings_gets_one_section_per_page():
    data = make_pdf([("Kapan bayar?", PLAIN), ("Awal bulan.", PLAIN)], [("Cuti", PLAIN)])
    document, _ = parse_document(data, "FAQ", "FAQ Uji")
    assert [s["section_id"] for s in document["sections"]] == ["FAQ-h1", "FAQ-h2"]


def test_scan_without_text_is_rejected():
    with pytest.raises(ValueError, match="OCR"):
        parse_document(make_pdf([]), "UJI", "Buku Uji")


def test_added_document_is_searched_cited_and_opened(monkeypatch):
    document, _ = parse_document(BOOK, "UJI", "Buku Uji 2025")
    engine = LiveRetriever(load_models=False, documents=[document])
    for question in ("Beasiswa zamrud apa?", "What is zamrud?"):
        assert engine.search(question)[0].section_id == "UJI-2.6b"
    source = chat.citations(engine.search("Beasiswa zamrud apa?")[:1], "id")[0]
    assert source["chapter"] == "Buku Uji 2025, hlm. 2"

    monkeypatch.setattr(live, "_instance", engine)
    client = TestClient(app)
    assert "zamrud" in client.get("/api/sections/UJI-2.6b").json()["text"]
    assert client.get("/api/sections/UJI-99").status_code == 404
