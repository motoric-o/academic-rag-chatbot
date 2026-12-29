# Academic RAG Chatbot (`regqa`)

**Model Scaling in Grounded Regulation QA**: comparing local quantized Qwen3 models against hosted open-weight models on a fixed RAG pipeline over a single translated campus regulation PDF.

See [docs/project_spec.md](docs/project_spec.md) for the full specification, ownership boundaries, and cross-scope contracts.

## Quick Start

### Docker (Recommended — Live Reload)
Works out of the box with hot reload for both FastAPI (`:8000`) and Vite (`:5173`):

```bash
# All members (CPU-safe backend + frontend)
docker compose up --build

# Stop all containers
docker compose --profile gpu down
```

- Frontend: http://localhost:5173
- Backend health check: http://localhost:8000/api/health

```bash
# GPU worker (optional — for anyone with an NVIDIA GPU running local models)
# Can be run on its own without starting backend/frontend:
docker compose --profile gpu up -d --build gpu

# Or start backend + frontend + GPU worker all together:
docker compose --profile gpu up --build

# Open a shell inside the GPU container
docker compose --profile gpu exec gpu bash

# Verify CUDA + bitsandbytes inside the GPU container
docker compose --profile gpu exec gpu uv run python -c "import torch, bitsandbytes as bnb; print('torch:', torch.__version__, 'cuda:', torch.cuda.is_available(), 'device:', torch.cuda.get_device_name(0) if torch.cuda.is_available() else None, 'bnb:', bnb.__version__)"
```

### Local Setup (Without Docker)

#### Python (3.11 via `uv`)
```bash
# Core CPU environment (works for all members)
uv sync --extra dev

# Member A (local GPU inference with RTX 3070 / CUDA)
uv sync --extra dev --extra local
```

### Frontend (React + TypeScript + Vite + Tailwind + Vitest)
```bash
cd frontend
npm install
npm run dev
```

### Environment Variables
Copy `.env.example` to `.env` and fill in any keys required for your role. Never commit `.env`.

---

## Live chat

The chat answers any question about the handbook. It searches with BM25 and bge-m3, then streams an answer with citations. The saved experiment answers stay available under **Rekaman uji** and are not affected.

1. Download the search model once (2.3 GB) and build the index: `python -m regqa.retrieval.live --download`. Without it the chat falls back to keyword search.
2. Set `GROQ_API_KEY` and `REGQA_API_MODE=live-hosted` in `.env`. For another OpenAI-compatible server, such as Ollama, set `REGQA_LLM_BASE_URL`, `REGQA_LLM_API_KEY` and `REGQA_LLM_MODEL` instead. Without a key the chat shows the matching passages only.

Right after a start the chat answers by keyword search and switches to the full search once the model has loaded (about half a minute). Greetings and questions far from every passage (`min_similarity`) open no book. Numbers in an answer are compared with the cited passages, and a number they do not contain is reported to the reader.

Settings are in `configs/live.yaml` and `configs/prompts/chat_v1.yaml`. Measure search quality with `python scripts/eval_live.py`.

### Add a document to the chat

    python -m regqa.ingest.add_document FILE.pdf --id FTRC --name "Buku Panduan FTRC 2025" --year 2025 --first-page 8 --notes NOTES.yaml

`NOTES.yaml` must say which PDF pages hold personal data, such as `private_pages: [54, 55]`, or `private_pages: []` if there are none. Their text is left out and their pictures are blurred. Compare the pages the command lists with the PDF, add corrected tables to the notes and run it again with `--replace`. Restart the server afterwards. Added documents live in `.tmp/documents/`, so they stay on this computer. The experiments never read them. See `data/DATA_SOURCES.md`.

## Team Sections (each owner maintains their own section)

### Member A — Local Models, Hardware, Compare & Telemetry
- **Scope:** `src/regqa/models/local_hf.py`, `src/regqa/evaluation/efficiency.py`, `src/regqa/analysis/tokenizer_stats.py`, `src/regqa/analysis/scaling_fit.py`, `configs/models/local_*`, `frontend/src/features/compare/`, `frontend/src/features/telemetry/`
- **Notes:** RTX 3070 (8 GB VRAM) is the reference machine for local latency/VRAM reporting. Verify CUDA + `bitsandbytes` in Week 1; Qwen3-0.6B 4-bit smoke test by end of Week 2.
- **Commands:**
  - CPU-safe unit tests: `uv run pytest tests/local/ -v`
  - GPU environment check (Docker GPU worker): `docker compose --profile gpu exec gpu uv run python -m regqa.models.local_hf --check-env`
  - Single-prompt smoke test (GPU worker): `docker compose --profile gpu exec gpu uv run python -m regqa.models.local_hf --config configs/models/local_qwen3_0.6b_4bit.yaml --smoke`
  - 20-call smoke suite + efficiency summary (GPU worker): `docker compose --profile gpu exec gpu uv run python -m regqa.models.local_hf --config configs/models/local_qwen3_0.6b_4bit.yaml --smoke-suite --repeats 2`
  - Efficiency summary CLI: `uv run python -m regqa.evaluation.efficiency <predictions.jsonl>`
  - Experiment A1 tokenizer stats (CPU-only): `uv run python -m regqa.analysis.tokenizer_stats --id-corpus .tmp/corpus.id.json --tokenizers Qwen/Qwen3-0.6B`
  - Scaling fit CLI (CPU-only): `uv run python -m regqa.analysis.scaling_fit --input <metrics.json> --metric strict_correctness`
  - Frontend tests (Compare & Telemetry): `cd frontend && npm test`

### Member B — Corpus, Retrieval & Deterministic Metrics
- **Scope:** `src/regqa/ingest/`, `src/regqa/translate/`, `src/regqa/retrieval/`, `configs/retrieval.yaml`, `data/`, deterministic evaluation modules, `scripts/make_tables.py`
- **Reports:** Run `make report` or `uv run python scripts/make_tables.py` from the repository root. The default evaluates saved predictions against the 110-question test split using `data/cache/full/contexts.jsonl`. It writes `results/report_tables.md` and `results/report_summary.json`.
- For a dev report, pass `--split dev --predictions <files>` and use `--contexts <cache>` only when every selected run received that cache. Report retrieved and oracle runs with their respective caches.
- The final automated evaluation follows the [approved scope adjustment](docs/CONTRACT_CHANGES.md#2026-12-10-scope-reduction-for-manual-annotation-tasks). Human ratings and second-annotator agreement are unavailable.

### Member C — Hosted Models, Pipeline & Backend API
- **Scope:** `src/regqa/models/base.py`, `hosted_openai_compat.py`, `rate_limiter.py`, `src/regqa/generation/`, `src/regqa/pipeline.py`, `src/regqa/api/`, `scripts/run_experiment.py`, shared configs & utils
- **Notes:**
  - Confirmed Groq free-tier model IDs & live limits (`x-ratelimit-limit-requests: 1000` RPD, `x-ratelimit-limit-tokens: 8000` TPM) for `openai/gpt-oss-20b`, `openai/gpt-oss-120b`, and `qwen/qwen3.8-27b`.
  - Backend `/api/ask` and `/api/compare` default to `replay` mode, serving saved predictions from `runs/` mapped against `data/eval/eval_set.jsonl`, `data/cache/contexts.jsonl`, and `data/source_en/corpus.json` (with canned fallback).
- **Commands:**
  - Unit tests: `pytest tests/hosted/ -v`
  - Hosted dev-split run: `python scripts/run_experiment.py --config configs/experiments/e3_hosted_dev.yaml --run-id <run_id>`
  - Export OpenAPI schema: `python scripts/export_openapi.py`

### Member D — Frontend & Model-Based Evaluation
- **Scope:** `frontend/` (except `compare/` and `telemetry/`), `faithfulness.py`, `judge.py`, `error_taxonomy.py`, `scripts/evaluate.py`, `results/`
- **Notes (Week 4, see [docs/MEMBER_D_WEEK4_REPORT.md](docs/MEMBER_D_WEEK4_REPORT.md)):**
  - `uv run python scripts/evaluate_week4_test.py` → audit + E5 + error taxonomy + answer classes K1–K11 + Bab/Halaman/Baris attribution for the 110-question test split (writes `results/week4_eval_d/` and the frontend data bundles). Add `--faithfulness` to run the NLI checker (needs the Hugging Face model).
  - `uv run python scripts/run_judge_week4.py` → batched, resumable Gemini judge over unique answers (needs `GEMINI_API_KEY`).
  - Frontend: new **Hasil Uji** page (Alt+6) and a **Jejak sumber** panel under every chat answer (Bab › pasal › P#·S# › halaman PDF/cetak › baris, with the original Indonesian line).
