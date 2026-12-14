"""Sanity-check the NLI faithfulness checker without human labels (Member D, Week 4).

Human rating was waived (CONTRACT_CHANGES 2026-12-10), so the NLI checker is
validated with two controls on the locked test split, for both premise modes:

* positive control - each gold answer against its own fed context (only questions
  whose gold evidence is in the top-4 passages): should score high;
* negative control - the same contexts paired with the gold answer of another
  question: should score low.

Separation = positive - negative. Also reports mean faithfulness of model answers
grouped by LLM-judge rating (0/2) when ``judge_cache.jsonl`` exists.

    REGQA_NLI_MODEL=<path or hub id> uv run python scripts/validate_nli.py --n 30
"""

# ruff: noqa: E501
from __future__ import annotations

import argparse
import hashlib
import json
import random
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "src"))
sys.path.insert(0, str(PROJECT_ROOT / "scripts"))

from evaluate_week4_test import CONTEXTS, EVAL_SET, OUT_DIR, SYSTEMS, load_jsonl  # noqa: E402
from regqa.evaluation import faithfulness as F  # noqa: E402


def mean(xs: list[float]) -> float:
    return round(sum(xs) / len(xs), 4) if xs else float("nan")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--n", type=int, default=30, help="questions / answers per control")
    ap.add_argument("--seed", type=int, default=3)
    args = ap.parse_args()

    ctx = {r["qid"]: r for r in load_jsonl(CONTEXTS)}
    gold = [
        r
        for r in load_jsonl(EVAL_SET)
        if r["split"] == "test" and r["answerable"] and ctx[r["id"]].get("evidence_in_context")
    ]
    rng = random.Random(args.seed)
    pos = rng.sample(gold, min(args.n, len(gold)))

    judge_path = OUT_DIR / "judge_cache.jsonl"
    judged: dict[int, list[tuple[str, str]]] = {0: [], 2: []}
    if judge_path.is_file():
        rating = {json.loads(x)["id"]: json.loads(x)["rating"] for x in judge_path.open()}
        seen: set[str] = set()
        for s in SYSTEMS:
            for row in load_jsonl(PROJECT_ROOT / s["dir"] / "predictions.jsonl"):
                p = row["parsed"]
                ans = "" if p.get("abstained") else str(p.get("answer_text", "")).strip()
                if not ans:
                    continue
                iid = hashlib.sha1(f"{row['qid']}\n{ans}".encode()).hexdigest()[:14]
                if iid in seen or rating.get(iid) not in judged:
                    continue
                seen.add(iid)
                judged[rating[iid]].append((row["qid"], ans))
        for k in judged:
            judged[k] = rng.sample(judged[k], min(args.n, len(judged[k])))

    def fed(qid: str) -> list[str]:
        return [c["text"] for c in ctx[qid]["chunks"][:4]]

    out: dict = {"nli_model": F.NLI_MODEL_LABEL, "n": len(pos), "seed": args.seed, "modes": {}}
    for mode in ("passage", "window"):
        F.PREMISE_MODE = mode
        P = [F.check_faithfulness(r["gold_answer"], fed(r["id"])).faithfulness_score for r in pos]
        N = [
            F.check_faithfulness(
                pos[(i + 7) % len(pos)]["gold_answer"], fed(r["id"])
            ).faithfulness_score
            for i, r in enumerate(pos)
        ]
        res = {
            "gold_own_context": mean(P),
            "gold_other_context": mean(N),
            "separation": round(mean(P) - mean(N), 4),
        }
        for k, items in judged.items():
            if items:
                res[f"model_answers_judge_{k}"] = mean(
                    [F.check_faithfulness(a, fed(q)).faithfulness_score for q, a in items]
                )
        out["modes"][mode] = res
        print(mode, res, flush=True)
    (OUT_DIR / "nli_validation.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
