# Handoff: Member D -> Member C (Makefile target & live-local note)

- **From:** Member D (Teofilus) · **To:** Member C (Francisco) · **Date:** 2026-12-14

1. **Optional Makefile targets** (Makefile is in your scope, so not edited):
   ```make
   eval-d:        ## Member D Week 4 test evaluation (E5, classes, attribution, UI data)
   	$(PYTHON) scripts/evaluate_week4_test.py
   eval-d-nli:    ## + NLI faithfulness (downloads cross-encoder/nli-deberta-v3-base)
   	$(PYTHON) scripts/evaluate_week4_test.py --faithfulness
   eval-d-judge:  ## Gemini judge over unique test answers (needs GEMINI_API_KEY)
   	$(PYTHON) scripts/run_judge_week4.py
   ```
2. **live-local:** `/api/models` lists `live-local` for Qwen3, but `routes.ask_question` serves
   every non-`live-hosted` mode from replay. The frontend now describes it that way ("dilayani
   lewat replay"); if a local adapter is added later, only `ScenarioPanel.tsx` needs a text update.
3. **Replay verification (Week 4 roadmap):** Chat, Sources, Compare, Telemetry and the new
   "Hasil Uji" page were exercised end-to-end against `uvicorn regqa.api.main:app` in replay mode
   with the merged E1/E2/E3 test runs — no console errors; cited passages map to section IDs.
