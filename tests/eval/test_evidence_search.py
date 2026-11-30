"""Tests for Member D multi-granularity document index and evidence search."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from regqa.evaluation.evidence_search import MultiGranularityIndex


SAMPLE_SECTIONS = [
    {
        "section_id": "1",
        "title": "Sekilas Program Sarjana Teknik Informatika",
        "page_start": 8,
        "page_end": 8,
        "text": (
            "Program Studi berdiri tahun 2003.\n\n"
            "Program Sarjana Teknik Informatika pada tanggal 07 Agustus 2023 telah mencapai "
            "peringkat akreditasi Unggul melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023."
        ),
    },
    {
        "section_id": "9.4",
        "title": "Prosedur Pengambilan STA dan/ atau TA",
        "page_start": 71,
        "page_end": 74,
        "text": (
            "1. Mahasiswa mengupload dokumen di website http://ta2.it.maranatha.edu/.\n"
            "2. Mahasiswa wajib menghadap dosen PIC minimal empat kali.\n"
            "7. Penilaian TA terdiri dari Prasidang TA (35%), Sidang USTA (55%), dan Publikasi (10%)."
        ),
    },
]


def test_splits_sections_into_paragraphs_sentences_and_words() -> None:
    index = MultiGranularityIndex(SAMPLE_SECTIONS)
    assert len(index.sections) == 2
    assert len(index.paragraphs) == 5  # 2 in §1, 3 numbered items in §9.4
    assert index.paragraphs[2].numbered_label == "1"
    assert index.paragraphs[4].numbered_label == "7"
    assert len(index.sentences) >= 5
    assert "unggul" in index.word_index
    assert "ta2.it.maranatha.edu" in index.word_index


def test_search_modes_return_paragraph_word_and_sentence_granularity() -> None:
    index = MultiGranularityIndex(SAMPLE_SECTIONS)

    p_hits = index.search("What accreditation grade did the program achieve?", mode="paragraph")
    assert p_hits
    assert p_hits[0].section_id == "1"
    assert p_hits[0].paragraph_id == "P2"
    assert p_hits[0].sentence_id is None

    s_hits = index.search("Prasidang USTA 35% 55%", mode="sentence")
    assert s_hits
    assert s_hits[0].section_id == "9.4"
    assert s_hits[0].paragraph_id == "P3"
    assert s_hits[0].sentence_id is not None
    assert s_hits[0].global_sentence_index is not None

    w_hits = index.search("LAM-INFOKOM", mode="word")
    assert w_hits
    assert w_hits[0].section_id == "1"
    assert w_hits[0].word_occurrences >= 1


def test_invalid_search_mode_raises() -> None:
    index = MultiGranularityIndex(SAMPLE_SECTIONS)
    with pytest.raises(ValueError, match="Unsupported search mode"):
        index.search("test", mode="invalid")  # type: ignore[arg-type]


def test_frontend_corpus_json_matches_50_real_sections_if_present() -> None:
    corpus_path = Path("frontend/src/data/handbookCorpus.json")
    if not corpus_path.is_file():
        pytest.skip("frontend/src/data/handbookCorpus.json not generated yet")
    payload = json.loads(corpus_path.read_text(encoding="utf-8"))
    assert payload["total_sections"] == 50
    assert payload["total_paragraphs"] > 100
    assert payload["total_sentences"] > 150
