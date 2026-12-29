"""Replay service for offline frontend development and real experiment replay.

Owner: Member C (Francisco Valentino; see docs/project_spec.md §12.1).
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from regqa.api.schemas import AskResponse, SourceCitation
from regqa.generation.parser import parse_output

_WORD_RE = re.compile(r"[a-z0-9]+")


def _normalize_text(text: str) -> str:
    return " ".join(_WORD_RE.findall(text.casefold()))


def _question_key(question: str) -> str:
    # Preserve digits, decimal points and operators that can change a question.
    return " ".join(question.casefold().split()).rstrip(" ?")


def _canonical_precision(precision: str) -> str:
    p = precision.strip().lower().replace("-", "")
    if p in ("4bit", "nf4"):
        return "4bit"
    if p in ("8bit", "int8"):
        return "8bit"
    return p


def display_precision(value: str) -> str:
    p = _canonical_precision(value)
    return {"4bit": "4-bit", "8bit": "8-bit", "mxfp4": "MXFP4"}.get(p, p)


def _model_aliases(model_id: str, precision: str = "") -> list[str]:
    """Generate normalized candidate model keys for matching predictions.jsonl records."""
    mid = model_id.strip().lower()
    cp = _canonical_precision(precision)
    aliases = [mid]
    if cp and not mid.endswith(f"-{cp}"):
        aliases.insert(0, f"{mid}-{cp}")
    # Strip trailing -4bit / -8bit / -fp16 if present
    for suffix in ("-4bit", "-8bit", "-fp16"):
        if mid.endswith(suffix):
            aliases.append(mid[: -len(suffix)])
    # Map short model config names to hosted IDs and vice versa
    alias_map = {
        "hosted_groq_gpt_oss_20b": "openai/gpt-oss-20b",
        "hosted_groq_gpt_oss_120b": "openai/gpt-oss-120b",
        "hosted_groq_qwen_27b": "qwen/qwen3.8-27b",
        "openai/gpt-oss-20b": "hosted_groq_gpt_oss_20b",
        "openai/gpt-oss-120b": "hosted_groq_gpt_oss_120b",
        "qwen/qwen3.8-27b": "hosted_groq_qwen_27b",
    }
    if mid in alias_map:
        aliases.append(alias_map[mid])
    return list(dict.fromkeys(aliases))


def _experiment_priority(path: Path) -> int:
    """Rank saved run directories so retrieved RAG runs take precedence over closed-book/smoke."""
    parts = [p.lower() for p in path.parts]
    retrieved = {"e3_local_vs_hosted", "e3_hosted_test", "e3_hosted_dev",
                 "e1_param_ladder", "e2_quantization"}
    if retrieved.intersection(parts):
        return 4
    if "e4_retrieved_dev" in parts:
        return 3
    if "e4_oracle_dev" in parts:
        return 2
    if "e0_closed_book" in parts:
        return 1
    return 0


class ReplayService:
    """Manages replay responses from real saved experiment logs, and frozen caches."""

    def __init__(
        self,
        runs_dir: str | Path = "runs",
        eval_path: str | Path = "data/eval/eval_set.jsonl",
        contexts_path: str | Path = "data/cache/full/contexts.jsonl",
        corpus_path: str | Path = "data/source_en/corpus.json",
    ) -> None:
        self.runs_dir = Path(runs_dir)
        self.eval_path = Path(eval_path)
        self.contexts_path = Path(contexts_path)
        self.corpus_path = Path(corpus_path)

        self.corpus_sections: dict[str, dict[str, Any]] = {}
        self.question_to_qid: dict[str, str] = {}
        self.contexts_by_qid: dict[str, list[dict[str, Any]]] = {}
        self.indexed_predictions: dict[str, dict[str, Any]] = {}
        self._prediction_priorities: dict[str, tuple[int, int, str]] = {}

        self.reload()

    def reload(self) -> None:
        """Load corpus sections, eval questions, retrieval cache, and saved run predictions."""
        self.corpus_sections.clear()
        self.question_to_qid.clear()
        self.contexts_by_qid.clear()
        self.indexed_predictions.clear()
        self._prediction_priorities.clear()

        self._load_corpus()
        self._load_eval_and_contexts()
        self._load_saved_runs()
        self.configurations = {
            (row["model"].lower(), display_precision(row["precision"]))
            for row in self.indexed_predictions.values() if row.get("precision")
        }

    def _load_corpus(self) -> None:
        if self.corpus_path.is_file():
            data = json.loads(self.corpus_path.read_text(encoding="utf-8"))
            self.corpus_sections = {str(sec["section_id"]): sec for sec in data["sections"]}

    def _load_eval_and_contexts(self) -> None:
        if self.eval_path.is_file():
            try:
                for line in self.eval_path.read_text(encoding="utf-8").splitlines():
                    line = line.strip()
                    if not line:
                        continue
                    row = json.loads(line)
                    qid = str(row.get("id") or row.get("qid") or "")
                    q_text = str(row.get("question", ""))
                    if qid and q_text:
                        self.question_to_qid[_question_key(q_text)] = qid
            except Exception:
                pass

        ctx_candidates = [self.contexts_path]
        if self.contexts_path == Path("data/cache/full/contexts.jsonl"):
            ctx_candidates.append(Path("data/cache/contexts.jsonl"))
        for ctx_p in ctx_candidates:
            if ctx_p.is_file():
                try:
                    for line in ctx_p.read_text(encoding="utf-8").splitlines():
                        line = line.strip()
                        if not line:
                            continue
                        row = json.loads(line)
                        qid = str(row.get("qid", ""))
                        if qid:
                            self.contexts_by_qid[qid] = list(row.get("chunks", []))
                    break
                except Exception:
                    continue

    def _load_saved_runs(self) -> None:
        """Scan runs directory for predictions.jsonl files, preferring retrieved RAG repeat 0."""
        if not self.runs_dir.is_dir():
            return

        for path in sorted(self.runs_dir.rglob("predictions.jsonl")):
            exp_prio = _experiment_priority(path)
            try:
                with open(path, encoding="utf-8") as f:
                    for line in f:
                        line = line.strip()
                        if not line:
                            continue
                        record = json.loads(line)
                        if record.get("error") is not None:
                            continue
                        model = str(record.get("model", "")).strip().lower()
                        qid = str(record.get("qid", "")).strip()
                        if not model or not qid:
                            continue
                        rep = int(record.get("repeat_idx", 0))
                        ts = str(record.get("timestamp", ""))
                        rank = (exp_prio, -rep, ts)
                        key = f"{model}:{qid}"
                        prev_rank = self._prediction_priorities.get(key)
                        if prev_rank is None or rank > prev_rank:
                            self.indexed_predictions[key] = record
                            self._prediction_priorities[key] = rank
            except Exception:
                continue

    def _resolve_qid(self, question: str) -> str | None:
        return self.question_to_qid.get(_question_key(question))

    def precisions(self, model_id: str) -> list[str]:
        values = set()
        for precision in ("4-bit", "8-bit", "fp16", "MXFP4"):
            for alias in _model_aliases(model_id, precision):
                if (alias, precision) in self.configurations:
                    values.add(precision)
        return sorted(values)

    def _resolve_context_chunks(self, qid: str, top_k: int) -> list[dict[str, Any]]:
        if qid in self.contexts_by_qid:
            return self.contexts_by_qid[qid][:top_k]
        if qid.startswith("dev_b_"):
            alias = f"draft_b_{qid[6:]}"
            if alias in self.contexts_by_qid:
                return self.contexts_by_qid[alias][:top_k]
        return []

    def retrieve_context_for_question(
        self,
        question: str,
        top_k: int = 4,
    ) -> list[dict[str, Any]]:
        """Use cached chunks for known questions and lexical search otherwise."""
        qid = self._resolve_qid(question)
        if qid:
            cached = self._resolve_context_chunks(qid, top_k)
            if cached:
                return cached

        q_tokens = set(_normalize_text(question).split())
        if not q_tokens or not self.corpus_sections:
            return []

        scored: list[tuple[float, dict[str, Any]]] = []
        for sid, sec in self.corpus_sections.items():
            title = str(sec.get("title", ""))
            text = str(sec.get("text", ""))
            if not text.strip():
                continue
            sec_tokens = set(_normalize_text(f"{title} {text}").split())
            overlap = len(q_tokens & sec_tokens)
            if overlap > 0:
                score = overlap / (len(q_tokens) ** 0.5)
                scored.append((
                    score,
                    {
                        "text": text[:1500],
                        "section_ids": [sid],
                        "header": f"[Section {sid} > {title}]",
                    },
                ))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [item[1] for item in scored[:top_k]]

    def build_citations(
        self,
        cited_ids: list[int],
        chunks: list[dict[str, Any]],
    ) -> list[SourceCitation]:
        """Map 1-indexed cited passage IDs to SourceCitation objects from context chunks."""
        citations: list[SourceCitation] = []
        for idx in cited_ids:
            if 1 <= idx <= len(chunks):
                chunk = chunks[idx - 1]
                sec_ids = chunk.get("section_ids") or []
                sid = str(sec_ids[0]) if sec_ids else f"passage_{idx}"
                sec_info = self.corpus_sections.get(sid, {})
                title = str(sec_info.get("title") or chunk.get("header") or f"Section {sid}")
                citations.append(
                    SourceCitation(
                        passage_idx=idx,
                        section_id=sid,
                        chapter=f"Section {sid}",
                        article=title,
                        text=str(chunk.get("text", "")),
                    )
                )
        return citations

    def get_section(self, section_id: str) -> dict[str, str] | None:
        sec = self.corpus_sections.get(str(section_id))
        if sec is not None:
            sid = str(sec["section_id"])
            return {
                "section_id": sid,
                "chapter": f"Section {sid}",
                "article": str(sec.get("title", f"Section {sid}")),
                "title": str(sec.get("title", "")),
                "text": str(sec.get("text", "")),
            }

        return None

    def replay_query(
        self,
        question: str,
        model_id: str,
        precision: str = "4-bit",
        top_k: int = 4,
    ) -> AskResponse | None:
        """Return only a saved prediction for this exact question and configuration."""
        qid = self._resolve_qid(question)
        requested = display_precision(precision)
        if qid:
            qid_candidates = [qid]
            if qid.startswith("dev_b_"):
                qid_candidates.append(f"draft_b_{qid[6:]}")
            for alias in _model_aliases(model_id, precision):
                rec = next(
                    (
                        self.indexed_predictions[f"{alias}:{cand_qid}"]
                        for cand_qid in qid_candidates
                        if f"{alias}:{cand_qid}" in self.indexed_predictions
                    ),
                    None,
                )
                if rec and display_precision(rec.get("precision", "")) == requested:
                    raw_output = str(rec.get("raw_output", ""))
                    parsed_dict = rec.get("parsed")
                    if isinstance(parsed_dict, dict):
                        answer_text = str(parsed_dict.get("answer_text", ""))
                        cited_ids = [int(i) for i in parsed_dict.get("cited_ids", [])]
                        abstained = bool(parsed_dict.get("abstained", False))
                        format_ok = bool(parsed_dict.get("format_ok", True))
                    else:
                        parsed = parse_output(raw_output)
                        answer_text = parsed.answer_text
                        cited_ids = parsed.cited_ids
                        abstained = parsed.abstained
                        format_ok = parsed.format_ok

                    chunks = self._resolve_context_chunks(qid, top_k)
                    citations = self.build_citations(cited_ids, chunks)

                    return AskResponse(
                        question=question,
                        model=model_id,
                        precision=display_precision(rec["precision"]),
                        qid=qid,
                        mode="replay",
                        answer_text=answer_text,
                        cited_sources=citations,
                        abstained=abstained,
                        format_ok=format_ok,
                        tokens_in=int(rec.get("tokens_in", 0)),
                        tokens_out=int(rec.get("tokens_out", 0)),
                        latency_s=float(rec.get("latency_s", 0.0)),
                        peak_vram_mb=rec.get("peak_vram_mb"),
                        raw_output=raw_output,
                    )

        return None
