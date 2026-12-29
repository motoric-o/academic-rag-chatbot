"""Measure the live chat search on the evaluation questions. Reads the locked files, writes nothing.

Tune on dev only. Run --split test once, to report the result.
"""

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))

from regqa.api.replay import ReplayService
from regqa.retrieval.live import LiveRetriever

# SYNTHETIC_FIXTURE: informal Indonesian probes, not part of the evaluation set.
INFORMAL = [
    ("Buat ngambil skripsi harus udah berapa SKS?", "9.1"),
    ("Kalau bimbingan KP kurang dari 8 kali gimana?", "8.4"),
    ("Syarat magang KP apa aja?", "8.1"),
    ("1 SKS praktikum itu berapa menit?", "4.2"),
    ("Email kaprodi apa?", "10"),
    ("Akreditasi prodi ini apa?", "1"),
    ("Mata kuliah pilihan totalnya berapa SKS?", "4.2"),
    ("Jaringan Komputer belajar apa aja?", "7.1"),
    ("Skripsi bentuknya bisa apa aja?", "9.3"),
    ("Cara daftar sidang KP gimana?", "8.6"),
]
# SYNTHETIC_FIXTURE: probes for the added FTRC handbook. A second section also holds the answer.
ADDED = [
    ("Cuti kuliah maksimal berapa semester?", "FTRC-1.8"),
    ("Biaya cuti berapa?", "FTRC-2.5"),
    ("Biaya per SKS informatika berapa?", "FTRC-2.4"),
    ("UTS semester genap kapan?", "FTRC-1.16"),
    ("Bayar uang kuliah lewat BCA gimana?", "FTRC-2.6"),
    ("IPK 2,7 bisa ambil berapa SKS?", "FTRC-1.5"),
    ("Kena DO kalau IPK di bawah berapa?", "FTRC-1.4"),
    ("Nyontek pas ujian sanksinya apa?", "FTRC-1.14"),
    ("Ada beasiswa apa aja?", "FTRC-2.6b"),
    ("Kapan batas bayar cicilan tahap 2 semester ganjil?", "FTRC-2.2"),
    ("Kalau mau mengundurkan diri gimana?", "FTRC-1.10"),
    ("Berapa tahun maksimal kuliah S1 informatika?", "FTRC-1.3"),
    ("How many semesters of leave can I take?", "FTRC-1.8"),
    ("How much is the fee per credit for informatics?", "FTRC-2.4"),
]


def recall(gold: list[set[str]], found: list[list[str]], k: int) -> float:
    return sum(len(g & set(f[:k])) / len(g) for g, f in zip(gold, found, strict=True)) / len(gold)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--handbook-only", action="store_true", help="leave out added documents")
    parser.add_argument("--split", choices=("dev", "test"), default="dev")
    args = parser.parse_args()

    lines = Path("data/eval/eval_set.jsonl").read_text(encoding="utf-8").splitlines()
    rows = [json.loads(line) for line in lines if line.strip()]
    rows = [r for r in rows if r["answerable"] and r["split"] == args.split]
    gold = [{span["section_id"] for span in r["gold_spans"]} for r in rows]

    def report(name: str, search) -> None:
        started = time.perf_counter()
        found = [search(r["question"], "en") for r in rows]
        speed = (time.perf_counter() - started) / len(rows)
        scores = "  ".join(f"R@{k} {recall(gold, found, k):.3f}" for k in (1, 3, 4))
        hits = [search(q, "id") for q, _ in INFORMAL]
        pairs = list(zip(hits, (section for _, section in INFORMAL), strict=True))
        informal = [sum(section in hit[:k] for hit, section in pairs) for k in (1, 4)]
        print(f"{name:15} {scores}  informal top1 {informal[0]} top4 {informal[1]}  {speed:.2f}s")

    engine = LiveRetriever(documents=[] if args.handbook_only else None)
    encoder, reranker = engine.encoder, engine.reranker

    def live(question: str, language: str) -> list[str]:
        return [p.section_id for p in engine.search(question, language=language)]

    print(f"{args.split}: {len(rows)} answerable questions")
    old = ReplayService()
    old.question_to_qid = {}  # treat every question as unseen
    report("old lexical", lambda q, _: [
        c["section_ids"][0] for c in old.retrieve_context_for_question(q, 5)])
    engine.encoder = engine.reranker = None
    report("bm25", live)
    if encoder is not None:
        engine.encoder = encoder
        report("hybrid", live)
        if engine.sections:
            for question, section in ADDED:
                hits = [p.section_id for p in engine.search(question)]
                print("  ok " if section in hits[:4] else "MISS ", question, section, hits)
    if reranker is not None:
        engine.reranker = reranker
        report("hybrid+rerank", live)


if __name__ == "__main__":
    main()
