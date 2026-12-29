"""Handbook pages: images, word index and the place of a sentence. Uses the real PDF, no models."""

import io
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from regqa.api import pages
from regqa.api.main import app
from regqa.retrieval import live
from regqa.retrieval.live import LiveRetriever


@pytest.fixture(scope="module")
def engine() -> LiveRetriever:
    return LiveRetriever(load_models=False, documents=[])


@pytest.fixture
def client(engine, monkeypatch, tmp_path):
    monkeypatch.setattr(live, "_instance", engine)
    monkeypatch.setattr(pages, "CACHE", tmp_path)
    # Added documents live only on some computers, so the tests see the handbook alone.
    monkeypatch.setattr(pages, "load_documents", list)
    pages.get_books.cache_clear()
    yield TestClient(app)
    pages.get_books.cache_clear()


def test_lists_every_page_with_sections_and_words(client):
    data = client.get("/api/pages").json()
    [book] = data["books"]
    assert (book["id"], len(book["sizes"]), len(book["titles"])) == ("TI", 74, 74)
    assert book["sections"]["8.4"] == [68, 69]
    assert 68 in book["words"]["pembimbing"]
    # The cover and the contents list every topic, so they would match every search.
    assert min(n for found in book["words"].values() for n in found) == 8


def test_draws_a_page_once_and_serves_it_from_the_cache(client, monkeypatch):
    image = Image.open(io.BytesIO(client.get("/api/pages/TI/68").content))
    assert (image.format, image.width) == ("WEBP", pages.PAGE_WIDTH)
    monkeypatch.setattr(pages, "draw", None)
    assert client.get("/api/pages/TI/68").status_code == 200


@pytest.mark.parametrize("path", ["TI/0", "TI/75", "ZZ/1", "ZZ/sheet"])
def test_unknown_pages_are_not_found(client, path):
    assert client.get(f"/api/pages/{path}").status_code == 404


def found_text(client, query, section_id="8.4"):
    section = pages.get_books()["TI"].sections[section_id]
    body = {"section_id": section_id, "text": section["text"], "query": query}
    place = client.post("/api/locate", json=body).json()
    boxes = [tuple(b) for b in place["boxes"]]
    assert all(0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1 for x0, y0, x1, y1 in boxes)
    units = pages.get_books()["TI"].units[place["page"]]
    return place["page"], next(u.text for u in units if list(u.boxes) == boxes)


def test_marks_the_sentence_that_supports_the_answer(client):
    page, text = found_text(client, "Bimbingan dengan dosen pembimbing utama minimal 8 kali")
    assert page == 68 and "minimal 8 kali per semester" in text
    page, text = found_text(client, "Kalau jumlah bimbingan kurang, nilai akhir turun satu grade")
    assert page == 68 and "dikurangi sebanyak satu grade" in text


def test_a_section_without_a_page_is_not_found(client):
    body = {"section_id": "99.9", "text": "x", "query": "y"}
    assert client.post("/api/locate", json=body).status_code == 404


def test_an_amount_is_not_cut_after_the_currency():
    words = [
        (0, 0, 9, 9, "Biaya", 0, 0, 0), (10, 0, 19, 9, "sebesar", 0, 0, 1),
        (20, 0, 29, 9, "Rp.", 0, 0, 2), (0, 10, 9, 19, "100.000,-", 0, 1, 0),
        (10, 10, 19, 19, "dibayar.", 0, 1, 1),
    ]
    [unit] = pages.split_units(words, 1, (100, 100))
    assert unit.text == "Biaya sebesar Rp. 100.000,- dibayar." and len(unit.boxes) == 2


def test_a_document_without_a_private_page_list_shows_no_pages(client, monkeypatch):
    book = pages.get_books()["TI"]
    corpus = pages.read_corpus(pages.live.CORPORA["id"].read_bytes(), language="id")
    old = {**corpus, "document": "UJI", "name": "Buku Uji"}
    for document, shown in ((old, False), ({**old, "private_pages": [68]}, True)):
        monkeypatch.setattr(pages, "load_documents", lambda d=document: [d])
        books = pages.get_books.__wrapped__()
        assert ("UJI" in books) is shown and books["TI"].path == book.path
    assert books["UJI"].private == {68}


def test_private_pages_are_blurred(client):
    book = pages.get_books()["TI"]
    with pages.pymupdf.open(book.path) as pdf:
        sharp = pages.draw(book, pdf[67], 300)
        hidden = pages.draw(replace(book, private=frozenset({68})), pdf[67], 300)
    assert sharp.convert("L").getextrema()[0] < 60 < hidden.convert("L").getextrema()[0]
