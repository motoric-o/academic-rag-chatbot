"""Pydantic request and response schemas (OpenAPI contract).

Owner: Member C (Francisco Valentino; see docs/project_spec.md §12.1).
Consumers: Member D (Frontend API types via openapi.json), Member A (Compare UI).
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    """Health check response."""

    status: str = Field("ok", description="Status string")
    mode: str = Field(
        "replay", description="Current operating mode (replay, live-hosted, live-local)"
    )


class ModelInfo(BaseModel):
    """Metadata describing a supported model configuration."""

    id: str = Field(..., description="Unique model identifier, e.g. 'qwen3-0.6b'")
    name: str = Field(..., description="Human-readable display name")
    family: str = Field(..., description="Architecture family, e.g. 'qwen3', 'gpt-oss', 'mock'")
    params_total_b: float | None = Field(None, description="Total parameters in billions")
    params_active_b: float | None = Field(
        None, description="Active parameters per token in billions (for MoE)"
    )
    precision: str = Field("4-bit", description="Quantization precision (4-bit, 8-bit, fp16, mock)")
    provider: str = Field("local", description="Provider location ('local', 'groq', 'mock')")
    replay_precisions: list[str] = Field(default_factory=list)
    available_modes: list[str] = Field(
        default_factory=lambda: ["replay", "live-hosted", "live-local"],
        description="Supported operational modes",
    )


class ModelsListResponse(BaseModel):
    """List of available models."""

    models: list[ModelInfo]


class SourceCitation(BaseModel):
    """Citation details linked to a context passage and original regulation section."""

    passage_idx: int = Field(..., description="1-indexed passage number in prompt context [n]")
    section_id: str = Field(..., description="Canonical section identifier, e.g. 'pasal_12'")
    chapter: str = Field(..., description="Chapter label, e.g. 'Chapter 3'")
    article: str = Field(..., description="Article label, e.g. 'Article 12'")
    text: str = Field(..., description="Passage or paragraph text")


class ApiError(BaseModel):
    """Structured error information for failures."""

    code: str = Field(
        ...,
        description=(
            "Error code: 'QUOTA_EXHAUSTED', 'MODEL_UNAVAILABLE', "
            "'TIMEOUT', 'FORMAT_FAILURE', 'GENERAL_ERROR'"
        ),
    )
    message: str = Field(..., description="Human-readable error explanation")
    details: dict[str, Any] = Field(
        default_factory=dict, description="Additional context or telemetry"
    )


class AskRequest(BaseModel):
    """Request payload for /api/ask."""

    question: str = Field(..., min_length=1, description="Question text")
    model_id: str = Field("qwen3-0.6b", description="Model ID to query")
    precision: str = Field("4-bit", description="Model precision (4-bit, 8-bit, fp16)")
    top_k: int = Field(4, ge=1, le=10, description="Number of context passages to feed")
    mode: Literal["replay", "live-hosted", "live-local"] = "replay"


class AskResponse(BaseModel):
    """Response payload for /api/ask."""

    question: str
    qid: str | None = None
    model: str
    precision: str
    mode: str
    answer_text: str
    cited_sources: list[SourceCitation] = Field(default_factory=list)
    abstained: bool = False
    format_ok: bool = True
    tokens_in: int = 0
    tokens_out: int = 0
    latency_s: float = 0.0
    peak_vram_mb: float | None = None
    raw_output: str = ""
    error: ApiError | None = None


class CompareRequest(BaseModel):
    """Request payload for side-by-side comparison (/api/compare)."""

    question: str = Field(..., min_length=1, description="Question text submitted to all models")
    model_ids: list[str] = Field(
        ..., min_length=2, max_length=3, description="2 or 3 model IDs to compare"
    )
    precision: str = Field("4-bit", description="Default precision to use across models")
    mode: Literal["replay"] = "replay"


class CompareResponse(BaseModel):
    """Response payload for side-by-side comparison (/api/compare)."""

    question: str
    results: list[AskResponse]


class SectionDetailResponse(BaseModel):
    """Details of a specific regulation section for the Sources panel."""

    section_id: str
    chapter: str
    article: str
    title: str = ""
    text: str


class ReviewLogEntry(BaseModel):
    """A single row from data/review_log.csv."""

    section_id: str
    reviewer: str
    review_date: str
    status: str
    error_type: str
    source_excerpt: str = ""
    draft_en_excerpt: str = ""
    corrected_en_excerpt: str = ""
    notes: str = ""


class CorpusReviewSection(BaseModel):
    """Combined ID source, EN draft, EN reviewed, and review status for one section."""

    section_id: str
    page_start: int
    page_end: int
    is_priority: bool
    id_title: str
    id_text: str
    draft_title: str
    draft_text: str
    reviewed_title: str
    reviewed_text: str
    has_changes: bool
    review: ReviewLogEntry | None = None


class CorpusReviewResponse(BaseModel):
    """Payload for GET /api/review/sections."""

    available: bool
    message: str | None = None
    total_sections: int = 0
    reviewed_count: int = 0
    priority_total: int = 0
    priority_reviewed: int = 0
    error_rate: float | None = None
    sections: list[CorpusReviewSection] = Field(default_factory=list)


class SaveReviewRequest(BaseModel):
    """Payload for POST /api/review/save."""

    section_id: str = Field(..., min_length=1)
    reviewer: str = Field(..., min_length=1, max_length=80, pattern=r"\S")
    status: str = Field(..., pattern="^(approved|corrected|flagged)$")
    error_type: str = Field("none", min_length=1)
    source_excerpt: str = ""
    draft_en_excerpt: str = ""
    corrected_en_excerpt: str = ""
    reviewed_title: str
    reviewed_text: str
    notes: str = ""


class EvalGoldSpan(BaseModel):
    """A gold section/paragraph reference in eval_set.jsonl."""

    section_id: str
    paragraph: str | None = None


class EvalQuestionItem(BaseModel):
    """A single question row from data/eval/eval_set.jsonl."""

    id: str
    question: str
    type: str
    answerable: bool
    gold_answer: str
    key_facts: list[list[str]] = Field(default_factory=list)
    gold_spans: list[EvalGoldSpan] = Field(default_factory=list)
    split: str
    annotator: str
    notes: str = ""


class EvalQuestionsResponse(BaseModel):
    """Payload for GET /api/eval/questions."""

    available: bool
    message: str | None = None
    total: int = 0
    dev_count: int = 0
    test_count: int = 0
    dev_target: int = 40
    test_target: int = 110
    by_type: dict[str, int] = Field(default_factory=dict)
    by_annotator: dict[str, int] = Field(default_factory=dict)
    questions: list[EvalQuestionItem] = Field(default_factory=list)
