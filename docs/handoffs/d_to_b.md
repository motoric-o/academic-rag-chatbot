# Handoff: Member D -> Member B (abstention metric & report integration)

- **From:** Member D (Teofilus, GitHub `MrKingkong27`) · **To:** Member B (Maliq) · **Date:** 2026-12-14
- **Scope reference:** spec §8 (output contract), §11.4 (abstention), §11.2 (faithfulness sidecar)

## 1. Qwen3-1.7B abstention = 0% is a format violation, not hallucination

All three Qwen3-1.7B runs answer unanswerable questions with `NOT_FOUND` **followed by**
`Sources: [1]` (example: `runs/local/e1_param_ladder/qwen3-1.7b-4bit/e1_rtx3070_v1`, `test_b_22`).
`parser.py` correctly sets `abstained = false` (contract §8 requires exactly `NOT_FOUND`), so
`results/report_tables.md` shows abstention recall 0% / false-answer 100% for 1.7B.

Member D's answer classes (`src/regqa/analysis/answer_classes.py`, class **K6 "Menolak, format
dilanggar"**) show these are refusals in substance: 93.3% of the 45 unanswerable predictions.

**Suggestion (no change made to your files):** add one sentence under the abstention table, e.g.
"Qwen3-1.7B appends `Sources: [n]` after `NOT_FOUND`; under the §8 contract these count as
non-abstentions. Semantic refusal rate: 93.3% (see results/week4_eval_d/report.md §6b)."
Strict correctness should stay as is.

## 2. Faithfulness column

`scripts/evaluate_week4_test.py --faithfulness` writes `faithfulness_results.json` next to each
test `predictions.jsonl`, which `report.py` already reads (`mean_faithfulness`). The file now also
contains `mean_faithfulness_answered` (excludes NOT_FOUND answers that are trivially faithful) and
`nli_model`/`threshold` — you may prefer `mean_faithfulness_answered` for the §11.7 target check.

## 3. Independent cross-check

Member D recomputed strict correctness + 95% CI for all 14 systems with the same `keyfact.py` and
`stats.bootstrap_ci`: identical to `results/report_tables.md`. The test-split checksum recomputed
with `validate_eval.split_sha256` matches `data/eval/eval_set.test.sha256`.

## 4. LLM judge finds strict false positives (B+ vs B)

The judge (all 1,204 unique answers rated; `results/week4_eval_d/judge_ratings.json`) agrees with
strict key-fact on 64–93% of predictions (Cohen's kappa 0.29–0.76 per system, highest for Qwen3.8-27B).
78 strict-correct predictions were rated 0. The largest group is `test_b_02` ("72 → B or B+?"):
answers like "**B+** (73 ≤ grade < 80)" pass strict because key fact `["B"]` matches inside "B+"
and `["67","73"]` matches "73". Similar cases in `test_b_20`. **Suggestion (no change made):** for
letter-grade facts, match on a word boundary that excludes `+`/`-` (e.g. regex `\bB\b(?![+\-])`),
or add a negative fact list. Strict numbers in the report are unchanged until you decide.

The opposite direction: 1.7B "NOT_FOUND + Sources" on unanswerable questions is rated 2 by the
judge (correct refusal in substance) but fails strict — this is why 1.7B agreement is lowest.
