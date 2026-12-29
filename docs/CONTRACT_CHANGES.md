# Cross-Scope Contract Changes

Per [docs/project_spec.md](project_spec.md) §0.1 & §0.3, cross-scope contracts must not be changed unilaterally. Record any proposed or agreed contract change below, naming the **owner** and every **consumer**.

## Template

### [YYYY-MM-DD] Short title
- **Contract:** (e.g., `eval_set.jsonl`, `ModelAdapter`, `predictions.jsonl`, `openapi.json`)
- **Owner:** Member X
- **Consumers:** Members Y, Z
- **Proposed by:** Member ?
- **Change:** Describe the exact field/interface change and migration impact.
- **Status:** Proposed | Approved | Applied

### 2026-11-22 Numbered handbook section IDs

- **Contract:** `corpus.json` sections, `eval_set.jsonl` gold spans, and retrieval cache `section_ids`.
- **Owner:** Member B. **Consumers:** Members A, C, and D.
- **Proposed by:** Member B.
- **Change:** The 2024 handbook uses numbered headings such as `8.1` and `6.1.10`. Store the exact number as a string in `sections[].section_id` and copy it across languages, gold spans, and retrieval metadata. Keep optional numbered items in `paragraph`. Use physical PDF page numbers in `page_start` and `page_end`.
- **Status:** Proposed. Git contains no formal eval set or corpus to migrate.

### 2026-12-10 Scope reduction for manual annotation tasks
- **Contract:** `docs/project_spec.md` §0.5, §9.2, §11.1 (20% second-annotator overlap and human rating sample)
- **Owner:** All members (coordinated by Member B / D)
- **Consumers:** Members A, B, D (reporting and evaluation)
- **Proposed by:** Member A
- **Change:**
  1. **20% question-overlap check (Cohen's kappa):** Completely waived for all members (including Member A).
  2. **Human rating sample (§11.1):** Completely waived for all members; evaluation relies on the automated pipeline (`keyfact`, `citation`, `abstention`, NLI `faithfulness`, and LLM `judge`).
- **Status:** Approved (solo/timeline scope adjustment; report as a limitation in final write-up).

### 2026-12-29 Live chat endpoint
- **Contract:** REST API. Adds `POST /api/chat` (server-sent events: `status`, `sources`, `token`, `done`, `error`).
- **Owner:** Member C. **Consumers:** Member D.
- **Proposed by:** Member B.
- **Change:** New endpoint in `src/regqa/api/chat.py`. `GET /api/sections/{id}` also opens documents added to the live chat, with IDs such as `FTRC-1.8`. `/ask`, `/compare`, the frozen retrieval cache, `rag_v1.yaml` and all results stay unchanged. The frontend no longer answers unseen questions from hard-coded rules in `realRetrieval.ts`. Extends the scope in `docs/project_spec.md` §1 and §12.1.
- **Status:** Proposed. Needs approval from Members C and D.

### 2026-12-29 Handbook pages endpoint
- **Contract:** REST API. Adds `GET /api/pages`, `GET /api/pages/{book_id}/sheet`, `GET /api/pages/{book_id}/{number}` and `POST /api/locate`.
- **Owner:** Member C. **Consumers:** Member D.
- **Proposed by:** Member B.
- **Change:** New endpoints in `src/regqa/api/pages.py` serve the real handbook pages and the place of a sentence on them, for the Chat page. They need the PDF on the server; without it, Chat still answers and shows no pages. Page numbers in `private_pages` of a document's notes are never served. Existing endpoints stay unchanged.
- **Status:** Proposed. Needs approval from Members C and D.

### 2026-12-29 Live chat: notices, number check and printed page numbers
- **Contract:** REST API, `POST /api/chat` and `GET /api/pages`.
- **Owner:** Member C. **Consumers:** Member D.
- **Proposed by:** Member B.
- **Change:** The `done` event gains `notice` (`greeting`, `thanks`, `about`, `unclear`, `off_topic`; no `sources` event is sent and no model is called) and `numbers` (`checked`, `unsupported`: numbers in the answer that the cited passages do not contain). The `status` event is no longer sent. Page numbers in `chapter` are the ones printed in the book; `page_offset` in `/api/pages` is the PDF page minus the printed number. `/api/locate` and corpus files keep PDF pages. After a start, questions are answered by keyword search until the search model has loaded.
- **Status:** Proposed. Needs approval from Members C and D.
