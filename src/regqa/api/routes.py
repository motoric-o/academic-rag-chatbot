"""API routes definition for Academic Regulation QA.

Owner: Member C (Francisco Valentino; see docs/project_spec.md §12.1).
"""

from __future__ import annotations

import copy
import csv
import json
import os
from datetime import date
from pathlib import Path

from fastapi import APIRouter, HTTPException, status

from regqa.api.replay import ReplayService
from regqa.api.schemas import (
    AskRequest,
    AskResponse,
    CompareRequest,
    CompareResponse,
    CorpusReviewResponse,
    CorpusReviewSection,
    EvalQuestionsResponse,
    HealthResponse,
    ModelInfo,
    ModelsListResponse,
    ReviewLogEntry,
    SaveReviewRequest,
    SectionDetailResponse,
)
from regqa.generation.parser import parse_output
from regqa.generation.prompt_builder import PromptBuilder
from regqa.models.base import GenerationConfig
from regqa.models.hosted_openai_compat import HostedOpenAICompatAdapter
from regqa.translate.review_log import FIELDS, PRIORITY, read_review_log

router = APIRouter(prefix="/api", tags=["Regulation QA"])
replay_service = ReplayService()
prompt_builder = PromptBuilder()


def normalize_precision(precision: str) -> str:
    """Normalize precision string representations defensively (spec §7.1 and handoff a_to_c)."""
    p = precision.strip().lower()
    if p in ("4bit", "4-bit"):
        return "4-bit"
    if p in ("8bit", "8-bit"):
        return "8-bit"
    return precision


# Available models catalog (spec §7 & §12.1)
SUPPORTED_MODELS: list[ModelInfo] = [
    ModelInfo(
        id="qwen3-0.6b",
        name="Qwen3 0.6B (Local)",
        family="qwen3",
        params_total_b=0.6,
        params_active_b=0.6,
        precision="4-bit",
        provider="local",
        available_modes=["replay", "live-local"],
    ),
    ModelInfo(
        id="qwen3-1.7b",
        name="Qwen3 1.7B (Local)",
        family="qwen3",
        params_total_b=1.7,
        params_active_b=1.7,
        precision="4-bit",
        provider="local",
        available_modes=["replay", "live-local"],
    ),
    ModelInfo(
        id="qwen3-4b",
        name="Qwen3 4B (Local)",
        family="qwen3",
        params_total_b=4.0,
        params_active_b=4.0,
        precision="4-bit",
        provider="local",
        available_modes=["replay", "live-local"],
    ),
    ModelInfo(
        id="qwen3-8b",
        name="Qwen3 8B (Local)",
        family="qwen3",
        params_total_b=8.2,
        params_active_b=8.2,
        precision="4-bit",
        provider="local",
        available_modes=["replay", "live-local"],
    ),
    ModelInfo(
        id="openai/gpt-oss-20b",
        name="GPT-OSS 20B (Groq Hosted MoE)",
        family="gpt-oss",
        params_total_b=20.91,
        params_active_b=3.61,
        precision="MXFP4",
        provider="groq",
        available_modes=["replay", "live-hosted"],
    ),
    ModelInfo(
        id="openai/gpt-oss-120b",
        name="GPT-OSS 120B (Groq Hosted MoE)",
        family="gpt-oss",
        params_total_b=116.83,
        params_active_b=5.13,
        precision="MXFP4",
        provider="groq",
        available_modes=["replay", "live-hosted"],
    ),
    ModelInfo(
        id="qwen/qwen3.8-27b",
        name="Qwen 27B Preview (Groq Hosted)",
        family="qwen3",
        params_total_b=27.0,
        params_active_b=27.0,
        precision="4-bit",
        provider="groq",
        available_modes=["replay", "live-hosted"],
    ),
    ModelInfo(
        id="mock-model",
        name="Mock Adapter (Testing)",
        family="mock",
        params_total_b=0.01,
        params_active_b=0.01,
        precision="mock",
        provider="mock",
        available_modes=["replay"],
    ),
]


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    """Return system status and current active mode."""
    mode = os.getenv("REGQA_API_MODE", "replay")
    return HealthResponse(status="ok", mode=mode)


@router.get("/models", response_model=ModelsListResponse)
def get_models() -> ModelsListResponse:
    """Return catalog of supported models, parameter scales, and hosting options."""
    return ModelsListResponse(models=SUPPORTED_MODELS)


@router.post("/ask", response_model=AskResponse)
def ask_question(request: AskRequest) -> AskResponse:
    """Query the regulation assistant with a question."""
    mode = os.getenv("REGQA_API_MODE", request.mode)
    precision = normalize_precision(request.precision)

    if mode == "live-hosted":
        api_key = os.getenv("GROQ_API_KEY", "")
        if not api_key:
            return AskResponse(
                question=request.question,
                model=request.model_id,
                precision=precision,
                mode=mode,
                answer_text="",
                error={
                    "code": "API_KEY_MISSING",
                    "message": "GROQ_API_KEY is not set in environment or .env file.",
                    "details": {"mode": mode},
                },
            )
        try:
            adapter = HostedOpenAICompatAdapter(
                model_id=request.model_id,
                api_key=api_key,
                precision=precision,
            )
            # Fetch sample context for demo query
            canned_sec = replay_service.get_section("pasal_12")
            chunks = (
                [
                    {
                        "text": canned_sec["text"],
                        "header": f"[{canned_sec['chapter']} > {canned_sec['article']}]",
                    }
                ]
                if canned_sec
                else []
            )
            messages = prompt_builder.build_rag_messages(request.question, chunks)
            gen_res = adapter.generate(
                messages, GenerationConfig(temperature=0.0, max_new_tokens=256)
            )

            if gen_res.error:
                return AskResponse(
                    question=request.question,
                    model=request.model_id,
                    precision=precision,
                    mode=mode,
                    answer_text="",
                    error={"code": "GENERATION_ERROR", "message": gen_res.error},
                )

            parsed = parse_output(gen_res.raw_output)
            return AskResponse(
                question=request.question,
                model=request.model_id,
                precision=precision,
                mode=mode,
                answer_text=parsed.answer_text,
                cited_sources=[],
                abstained=parsed.abstained,
                format_ok=parsed.format_ok,
                tokens_in=gen_res.tokens_in,
                tokens_out=gen_res.tokens_out,
                latency_s=gen_res.latency_s,
                peak_vram_mb=gen_res.peak_vram_mb,
                raw_output=gen_res.raw_output,
            )
        except Exception as e:
            return AskResponse(
                question=request.question,
                model=request.model_id,
                precision=request.precision,
                mode=mode,
                answer_text="",
                error={"code": "HOSTED_ERROR", "message": str(e)},
            )

    # Default fallback: replay mode
    return replay_service.replay_query(
        question=request.question,
        model_id=request.model_id,
        precision=request.precision,
        top_k=request.top_k,
    )


@router.post("/compare", response_model=CompareResponse)
def compare_models(request: CompareRequest) -> CompareResponse:
    """Compare answers from 2 to 3 models for the same question."""
    results: list[AskResponse] = []
    precision = normalize_precision(request.precision)
    for model_id in request.model_ids:
        res = replay_service.replay_query(
            question=request.question,
            model_id=model_id,
            precision=precision,
        )
        results.append(res)
    return CompareResponse(question=request.question, results=results)


@router.get("/sections/{section_id}", response_model=SectionDetailResponse)
def get_section(section_id: str) -> SectionDetailResponse:
    """Retrieve regulation section details for the Sources panel in frontend."""
    sec = replay_service.get_section(section_id)
    if not sec:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Section '{section_id}' not found in cached corpus.",
        )
    return SectionDetailResponse(
        section_id=sec["section_id"],
        chapter=sec["chapter"],
        article=sec["article"],
        title=sec.get("title", ""),
        text=sec["text"],
    )


def _review_paths() -> tuple[Path, Path, Path, Path]:
    base = Path(os.getenv("REGQA_REVIEW_BASE_DIR", "."))
    return (
        base / ".tmp" / "corpus.id.json",
        base / ".tmp" / "corpus.en.draft.json",
        base / ".tmp" / "corpus.en.reviewed.json",
        base / "data" / "review_log.csv",
    )


@router.get("/review/sections", response_model=CorpusReviewResponse)
def get_review_sections() -> CorpusReviewResponse:
    """Return ID source, EN draft, EN reviewed, and review_log.csv status per section."""
    id_path, draft_path, reviewed_path, log_path = _review_paths()
    if not id_path.is_file() or not draft_path.is_file():
        return CorpusReviewResponse(
            available=False,
            message=(
                "Missing .tmp/corpus.id.json or .tmp/corpus.en.draft.json. "
                "Generate or place both files in .tmp/ to use the Bilingual Review viewer."
            ),
        )

    id_corpus = json.loads(id_path.read_text(encoding="utf-8"))
    draft_corpus = json.loads(draft_path.read_text(encoding="utf-8"))
    reviewed_corpus = (
        json.loads(reviewed_path.read_text(encoding="utf-8"))
        if reviewed_path.is_file()
        else copy.deepcopy(draft_corpus)
    )

    id_by_id = {str(s["section_id"]): s for s in id_corpus.get("sections", [])}
    draft_by_id = {str(s["section_id"]): s for s in draft_corpus.get("sections", [])}
    rev_by_id = {str(s["section_id"]): s for s in reviewed_corpus.get("sections", [])}
    section_ids = set(id_by_id)

    review_rows = (
        read_review_log(log_path, section_ids) if log_path.is_file() else {}
    )

    sections: list[CorpusReviewSection] = []
    for sec_id, id_sec in id_by_id.items():
        d_sec = draft_by_id.get(sec_id, {})
        r_sec = rev_by_id.get(sec_id, d_sec)
        d_title = str(d_sec.get("title", ""))
        d_text = str(d_sec.get("text", ""))
        r_title = str(r_sec.get("title", ""))
        r_text = str(r_sec.get("text", ""))
        row = review_rows.get(sec_id)
        sections.append(
            CorpusReviewSection(
                section_id=sec_id,
                page_start=int(id_sec.get("page_start", 0)),
                page_end=int(id_sec.get("page_end", 0)),
                is_priority=sec_id in PRIORITY,
                id_title=str(id_sec.get("title", "")),
                id_text=str(id_sec.get("text", "")),
                draft_title=d_title,
                draft_text=d_text,
                reviewed_title=r_title,
                reviewed_text=r_text,
                has_changes=(d_title != r_title or d_text != r_text),
                review=ReviewLogEntry(**row) if row else None,
            )
        )

    priority_total = sum(1 for s in sections if s.is_priority)
    priority_reviewed = sum(1 for s in sections if s.is_priority and s.review is not None)
    reviewed_count = len(review_rows)
    errors = sum(1 for r in review_rows.values() if r["status"] != "approved")
    error_rate = round(errors / reviewed_count, 4) if reviewed_count else None

    return CorpusReviewResponse(
        available=True,
        total_sections=len(sections),
        reviewed_count=reviewed_count,
        priority_total=priority_total,
        priority_reviewed=priority_reviewed,
        error_rate=error_rate,
        sections=sections,
    )


@router.post("/review/save", response_model=CorpusReviewSection)
def save_section_review(request: SaveReviewRequest) -> CorpusReviewSection:
    """Save reviewed text to .tmp/corpus.en.reviewed.json and upsert data/review_log.csv."""
    id_path, draft_path, reviewed_path, log_path = _review_paths()
    if not id_path.is_file() or not draft_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Missing .tmp/corpus.id.json or .tmp/corpus.en.draft.json.",
        )

    id_corpus = json.loads(id_path.read_text(encoding="utf-8"))
    draft_corpus = json.loads(draft_path.read_text(encoding="utf-8"))
    reviewed_corpus = (
        json.loads(reviewed_path.read_text(encoding="utf-8"))
        if reviewed_path.is_file()
        else copy.deepcopy(draft_corpus)
    )

    id_by_id = {str(s["section_id"]): s for s in id_corpus.get("sections", [])}
    if request.section_id not in id_by_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown section_id: {request.section_id}",
        )

    # Validate new review_log.csv row in memory BEFORE writing to disk
    existing = read_review_log(log_path, set(id_by_id)) if log_path.is_file() else {}
    new_row = {
        "section_id": request.section_id,
        "reviewer": request.reviewer.strip(),
        "review_date": date.today().isoformat(),
        "status": request.status,
        "error_type": request.error_type if request.status != "approved" else "none",
        "source_excerpt": request.source_excerpt.strip(),
        "draft_en_excerpt": request.draft_en_excerpt.strip(),
        "corrected_en_excerpt": request.corrected_en_excerpt.strip(),
        "notes": request.notes.strip(),
    }
    if new_row["status"] == "corrected" and not all(
        new_row[f]
        for f in ("source_excerpt", "draft_en_excerpt", "corrected_en_excerpt")
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "corrected reviews require source_excerpt, "
                "draft_en_excerpt, and corrected_en_excerpt"
            ),
        )
    existing[request.section_id] = new_row

    # Update .tmp/corpus.en.reviewed.json
    for sec in reviewed_corpus.get("sections", []):
        if str(sec["section_id"]) == request.section_id:
            sec["title"] = request.reviewed_title
            sec["text"] = request.reviewed_text
            break
    reviewed_path.parent.mkdir(parents=True, exist_ok=True)
    reviewed_path.write_text(
        json.dumps(reviewed_corpus, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(FIELDS))
        writer.writeheader()
        for sid in sorted(existing):
            writer.writerow(existing[sid])

    try:
        read_review_log(log_path, set(id_by_id))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    d_sec = next(
        (s for s in draft_corpus.get("sections", []) if str(s["section_id"]) == request.section_id),
        {},
    )
    id_sec = id_by_id[request.section_id]
    d_title = str(d_sec.get("title", ""))
    d_text = str(d_sec.get("text", ""))
    return CorpusReviewSection(
        section_id=request.section_id,
        page_start=int(id_sec.get("page_start", 0)),
        page_end=int(id_sec.get("page_end", 0)),
        is_priority=request.section_id in PRIORITY,
        id_title=str(id_sec.get("title", "")),
        id_text=str(id_sec.get("text", "")),
        draft_title=d_title,
        draft_text=d_text,
        reviewed_title=request.reviewed_title,
        reviewed_text=request.reviewed_text,
        has_changes=(d_title != request.reviewed_title or d_text != request.reviewed_text),
        review=ReviewLogEntry(**new_row),
    )


@router.get("/eval/questions", response_model=EvalQuestionsResponse)
def get_eval_questions() -> EvalQuestionsResponse:
    """Return questions and progress counts from data/eval/eval_set.jsonl."""
    base = Path(os.getenv("REGQA_REVIEW_BASE_DIR", "."))
    eval_path = base / "data" / "eval" / "eval_set.jsonl"
    if not eval_path.is_file():
        return EvalQuestionsResponse(
            available=False,
            message="data/eval/eval_set.jsonl not found.",
        )

    questions = []
    by_type: dict[str, int] = {}
    by_annotator: dict[str, int] = {}
    dev_count = 0
    test_count = 0

    for line in eval_path.read_text(encoding="utf-8-sig").splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        row = json.loads(stripped)
        questions.append(row)
        q_type = str(row.get("type", "unknown"))
        by_type[q_type] = by_type.get(q_type, 0) + 1
        annotator = str(row.get("annotator", "unknown"))
        by_annotator[annotator] = by_annotator.get(annotator, 0) + 1
        if row.get("split") == "dev":
            dev_count += 1
        elif row.get("split") == "test":
            test_count += 1

    return EvalQuestionsResponse(
        available=True,
        total=len(questions),
        dev_count=dev_count,
        test_count=test_count,
        by_type=by_type,
        by_annotator=by_annotator,
        questions=questions,
    )
