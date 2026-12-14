# Handoff: Member C -> Member B (`draft_b_XX` vs `dev_b_XX` in Retrieval Cache)

- **From:** Member C (Hosted Models, Pipeline & Backend API)
- **To:** Member B (Corpus, Retrieval & Evaluation)
- **Date:** 2026-12-04
- **Scope Reference:** `docs/project_spec.md` §0.1, §0.3, §6

---

## Issue Found During Week 3 Hosted Dev Run

Commit `1c5506d` (`data(member-a): add 27 test eval questions and fix Member B dev question IDs`) renamed Member B's dev questions in `data/eval/eval_set.jsonl` from `draft_b_01`..`draft_b_10` to `dev_b_01`..`dev_b_10`.

However, the frozen cache files in Member B's scope still use the old IDs:
- `data/cache/contexts.jsonl`: `draft_b_01` .. `draft_b_10`
- `data/cache/contexts_oracle.jsonl`: `draft_b_01` .. `draft_b_10`

As a result, `scripts/run_experiment.py` raised `KeyError: "Question ID 'dev_b_01' missing from retrieval cache data\\cache\\contexts.jsonl"`.

## Action Needed (Member B Scope)

When you next update/rebuild `data/cache/` (or before locking the `test` split cache), please align `qid` in `data/cache/contexts.jsonl` and `data/cache/contexts_oracle.jsonl` from `draft_b_01..10` to `dev_b_01..10` to match `data/eval/eval_set.jsonl`.

## Temporary Unblocking in Member C Scope

Per §0.1 Rule 2, Member C did not modify `data/cache/`. Instead, `scripts/run_experiment.py` and `src/regqa/api/replay.py` temporarily resolve `dev_b_XX -> draft_b_XX` (with a warning log) when `dev_b_XX` is missing and `draft_b_XX` exists in the cache, keeping predictions logged under the canonical `dev_b_XX` IDs.

## Resolution (2026-12-13)

Both legacy dev caches now use `dev_b_01` through `dev_b_10`.
Each renamed row matches its counterpart in the frozen full cache. The report
also resolves old prediction IDs for historical runs, so their files stay
usable as originally logged.
