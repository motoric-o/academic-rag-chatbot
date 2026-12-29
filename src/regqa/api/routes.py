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
from tempfile import TemporaryDirectory
from threading import Lock

from fastapi import APIRouter, HTTPException, status

from regqa.api.pages import printed_page
from regqa.api.replay import ReplayService, display_precision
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
from regqa.retrieval import live
from regqa.translate.review_log import ERROR_TYPES, FIELDS, PRIORITY, read_review_log

_review_lock = Lock()
router = APIRouter(prefix="/api", tags=["Regulation QA"])
replay_service = ReplayService()
prompt_builder = PromptBuilder()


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
    ),
    ModelInfo(
        id="qwen3-1.7b",
        name="Qwen3 1.7B (Local)",
        family="qwen3",
        params_total_b=1.7,
        params_active_b=1.7,
        precision="4-bit",
        provider="local",
    ),
    ModelInfo(
        id="qwen3-4b",
        name="Qwen3 4B (Local)",
        family="qwen3",
        params_total_b=4.0,
        params_active_b=4.0,
        precision="4-bit",
        provider="local",
    ),
    ModelInfo(
        id="qwen3-8b",
        name="Qwen3 8B (Local)",
        family="qwen3",
        params_total_b=8.2,
        params_active_b=8.2,
        precision="4-bit",
        provider="local",
    ),
    ModelInfo(
        id="openai/gpt-oss-20b",
        name="GPT-OSS 20B (Groq Hosted MoE)",
        family="gpt-oss",
        params_total_b=20.91,
        params_active_b=3.61,
        precision="MXFP4",
        provider="groq",
    ),
    ModelInfo(
        id="openai/gpt-oss-120b",
        name="GPT-OSS 120B (Groq Hosted MoE)",
        family="gpt-oss",
        params_total_b=116.83,
        params_active_b=5.13,
        precision="MXFP4",
        provider="groq",
    ),
    ModelInfo(
        id="qwen/qwen3.8-27b",
        name="Qwen 27B Preview (Groq Hosted)",
        family="qwen3",
        params_total_b=27.0,
        params_active_b=27.0,
        precision="4-bit",
        provider="groq",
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
    models = []
    for model in SUPPORTED_MODELS:
        precisions = replay_service.precisions(model.id)
        modes = ["replay"] if precisions else []
        if (model.provider == "groq" and os.getenv("REGQA_API_MODE") == "live-hosted"
                and os.getenv("GROQ_API_KEY")):
            modes.append("live-hosted")
        capabilities = {"replay_precisions": precisions, "available_modes": modes}
        models.append(model.model_copy(update=capabilities))
    return ModelsListResponse(models=models)


def _model(model_id: str) -> ModelInfo:
    for model in SUPPORTED_MODELS:
        if model.id == model_id:
            return model
    raise HTTPException(422, "Model tidak dikenal.")


def _replay(question: str, model: ModelInfo, precision: str, top_k: int = 4) -> AskResponse:
    if not question.strip():
        raise HTTPException(422, "Pertanyaan tidak boleh kosong.")
    if precision not in replay_service.precisions(model.id):
        raise HTTPException(422, f"{model.name} tidak memiliki rekaman {precision}.")
    result = replay_service.replay_query(question, model.id, precision, top_k)
    if result is None:
        raise HTTPException(404, f"Tidak ada rekaman {model.name} untuk pertanyaan ini.")
    return result


@router.post("/ask", response_model=AskResponse)
def ask_question(request: AskRequest) -> AskResponse:
    """Query the regulation assistant with a question."""
    model = _model(request.model_id)
    mode = request.mode
    precision = display_precision(request.precision)
    if mode == "replay":
        return _replay(request.question, model, precision, request.top_k)

    if mode == "live-hosted" and os.getenv("REGQA_API_MODE") == mode and model.provider == "groq":
        if precision != model.precision or not request.question.strip():
            raise HTTPException(422, "Periksa pertanyaan dan presisi model.")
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
            chunks = replay_service.retrieve_context_for_question(
                request.question, top_k=request.top_k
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
                    error={"code": "GENERATION_ERROR", "message": "Model gagal membuat jawaban."},
                )

            parsed = parse_output(gen_res.raw_output)
            cited_sources = replay_service.build_citations(parsed.cited_ids, chunks)
            return AskResponse(
                question=request.question,
                model=request.model_id,
                precision=precision,
                mode=mode,
                answer_text=parsed.answer_text,
                cited_sources=cited_sources,
                abstained=parsed.abstained,
                format_ok=parsed.format_ok,
                tokens_in=gen_res.tokens_in,
                tokens_out=gen_res.tokens_out,
                latency_s=gen_res.latency_s,
                peak_vram_mb=gen_res.peak_vram_mb,
                raw_output=gen_res.raw_output,
            )
        except Exception:
            return AskResponse(
                question=request.question,
                model=request.model_id,
                precision=request.precision,
                mode=mode,
                answer_text="",
                error={"code": "HOSTED_ERROR", "message": "Layanan model tidak tersedia."},
            )

    raise HTTPException(422, "Mode tidak tersedia untuk model ini di server.")


@router.post("/compare", response_model=CompareResponse)
def compare_models(request: CompareRequest) -> CompareResponse:
    """Compare answers from 2 to 3 models for the same question."""
    if len(set(request.model_ids)) != len(request.model_ids):
        raise HTTPException(422, "Pilih model yang berbeda.")
    results = []
    for model_id in request.model_ids:
        model = _model(model_id)
        # The selector controls local quantization. Hosted weights have a fixed precision.
        precision = (model.precision if model.provider == "groq"
                     else display_precision(request.precision))
        results.append(_replay(request.question, model, precision))
    return CompareResponse(question=request.question, results=results)


@router.get("/sections/{section_id}", response_model=SectionDetailResponse)
def get_section(section_id: str) -> SectionDetailResponse:
    """Retrieve regulation section details for the Sources panel in frontend."""
    sec = replay_service.get_section(section_id)
    if not sec and "-" in section_id and section_id in (added := live.get_retriever().sections):
        document, section = added[section_id]
        return SectionDetailResponse(
            section_id=section_id,
            chapter=f"{document['name']}, hlm. {printed_page(section_id, section['page_start'])}",
            article=section["title"],
            title=section["title"],
            text=section["text"],
        )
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
                "Untuk menyimpan di server, sediakan .tmp/corpus.id.json dan "
                ".tmp/corpus.en.draft.json dari batch terjemahan yang sama."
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
    with _review_lock:
        return _save_section_review(request)


def _save_section_review(request: SaveReviewRequest) -> CorpusReviewSection:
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
    if request.status != "approved" and request.error_type not in ERROR_TYPES:
        raise HTTPException(400, "Jenis koreksi tidak valid.")
    existing[request.section_id] = new_row

    # Update .tmp/corpus.en.reviewed.json
    for sec in reviewed_corpus.get("sections", []):
        if str(sec["section_id"]) == request.section_id:
            sec["title"] = request.reviewed_title
            sec["text"] = request.reviewed_text
            break
    else:
        raise HTTPException(409, "Pasal tidak ditemukan dalam draf tinjauan.")
    # Stage and validate both files before replacing the previous review.
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=reviewed_path.parent) as tmp:
        staged_log = Path(tmp) / log_path.name
        staged_text = Path(tmp) / reviewed_path.name
        staged_text.write_text(
            json.dumps(reviewed_corpus, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        with staged_log.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=list(FIELDS))
            writer.writeheader()
            writer.writerows(existing[sid] for sid in sorted(existing))
        try:
            read_review_log(staged_log, set(id_by_id))
        except ValueError as exc:
            raise HTTPException(400, "Log tinjauan tidak valid.") from exc

        previous = reviewed_path.read_bytes() if reviewed_path.exists() else None
        staged_text.replace(reviewed_path)
        try:
            staged_log.replace(log_path)
        except OSError:
            if previous is None:
                reviewed_path.unlink()
            else:
                staged_text.write_bytes(previous)
                staged_text.replace(reviewed_path)
            raise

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
