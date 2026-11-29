"""Tests for the Bilingual Corpus Review & Diff API endpoints."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi import HTTPException

from regqa.api.routes import get_review_sections, save_section_review
from regqa.api.schemas import SaveReviewRequest


def test_review_sections_and_save_roundtrip(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    tmp_dir = tmp_path / ".tmp"
    data_dir = tmp_path / "data"
    tmp_dir.mkdir()
    data_dir.mkdir()

    (tmp_dir / "corpus.id.json").write_text(
        json.dumps(
            {
                "language": "id",
                "source_sha256": "abc",
                "sections": [
                    {
                        "section_id": "6.1.10",
                        "title": "Konversi Nilai",
                        "text": "dan kompetensi",
                        "page_start": 22,
                        "page_end": 23,
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    (tmp_dir / "corpus.en.draft.json").write_text(
        json.dumps(
            {
                "language": "en",
                "source_sha256": "abc",
                "sections": [
                    {
                        "section_id": "6.1.10",
                        "title": "Grade Conversion",
                        "text": "dan -> and competencies",
                        "page_start": 22,
                        "page_end": 23,
                    }
                ],
            }
        ),
        encoding="utf-8",
    )

    monkeypatch.setenv("REGQA_REVIEW_BASE_DIR", str(tmp_path))

    body = get_review_sections()
    assert body.available is True
    assert body.total_sections == 1
    assert body.reviewed_count == 0
    assert body.sections[0].has_changes is False

    # Missing excerpts for 'corrected' should raise 400 without corrupting review_log.csv
    with pytest.raises(HTTPException) as exc_info:
        save_section_review(
            SaveReviewRequest(
                section_id="6.1.10",
                reviewer="A",
                status="corrected",
                error_type="mistranslation",
                reviewed_title="Grade Conversion",
                reviewed_text="and competencies",
            )
        )
    assert exc_info.value.status_code == 400
    assert not (data_dir / "review_log.csv").exists()

    saved = save_section_review(
        SaveReviewRequest(
            section_id="6.1.10",
            reviewer="A",
            status="corrected",
            error_type="mistranslation",
            source_excerpt="dan kompetensi",
            draft_en_excerpt="dan -> and competencies",
            corrected_en_excerpt="and competencies",
            reviewed_title="Grade Conversion",
            reviewed_text="and competencies",
            notes="Fixed dan -> artifact",
        )
    )
    assert saved.has_changes is True
    assert saved.review is not None
    assert saved.review.status == "corrected"
    assert (tmp_dir / "corpus.en.reviewed.json").is_file()
    assert (data_dir / "review_log.csv").is_file()
