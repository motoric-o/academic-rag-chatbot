/**
 * Sentence-level citation attachment for the cited-answer view.
 *
 * 1. Explicit `[n]` markers in the answer win (and are stripped from the text).
 * 2. Otherwise a sentence is linked to the cited passage(s) that contain most
 *    of its content words (lexical overlap ≥ MIN_OVERLAP).
 * 3. If nothing matched, every source is attached to the last sentence so the
 *    citations are never lost.
 * ponytail: lexical overlap, not semantic attribution; switch to per-sentence
 * markers from the generator once the prompt emits them.
 */

import type { SourceCitation } from "../../api/types";

export interface AnswerSegment {
  text: string;
  refs: number[];
}

const MIN_OVERLAP = 0.4;
const MAX_REFS_PER_SENTENCE = 2;
const MARKER = /\s*\[(\d+)\]/g;

function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
}

function splitSentences(text: string): string[] {
  if (typeof Intl === "undefined" || !("Segmenter" in Intl)) return [text];
  const seg = new Intl.Segmenter(undefined, { granularity: "sentence" });
  // Re-join false breaks after abbreviations ("No. 069/SK", "pp. 8"): a real
  // sentence never starts with a digit or a lowercase letter.
  return Array.from(seg.segment(text), (s) => s.segment).reduce<string[]>((out, s) => {
    if (out.length > 0 && /^[\p{Ll}\p{N}]/u.test(s)) out[out.length - 1] += s;
    else out.push(s);
    return out;
  }, []);
}

export function attachCitations(
  answer: string,
  sources: SourceCitation[],
): AnswerSegment[] {
  const valid = new Set(sources.map((s) => s.passage_idx));
  const sentences = splitSentences(answer);
  const sourceWords = sources.map((s) => ({
    idx: s.passage_idx,
    vocab: new Set(words(s.text)),
  }));
  const hasMarkers = sources.length > 0 && /\[\d+\]/.test(answer);

  const segments = sentences.map((sentence): AnswerSegment => {
    if (hasMarkers) {
      const refs = [...sentence.matchAll(MARKER)]
        .map((m) => Number(m[1]))
        .filter((n) => valid.has(n));
      return { text: sentence.replace(MARKER, ""), refs: [...new Set(refs)] };
    }
    const w = words(sentence);
    if (w.length === 0) return { text: sentence, refs: [] };
    const refs = sourceWords
      .map((s) => ({ idx: s.idx, score: w.filter((x) => s.vocab.has(x)).length / w.length }))
      .filter((s) => s.score >= MIN_OVERLAP)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_REFS_PER_SENTENCE)
      .map((s) => s.idx);
    return { text: sentence, refs };
  });

  if (sources.length > 0 && segments.length > 0 && segments.every((s) => s.refs.length === 0)) {
    segments[segments.length - 1].refs = sources.map((s) => s.passage_idx);
  }
  return segments;
}

const HANDBOOK = "Buku Panduan S1 Teknik Informatika 2024";

/** "Buku Panduan FTRC 2025, hlm. 18" names its book. "Bab 8, hlm. 60" is the study program's own. */
export function bookOf(source: SourceCitation): { name: string; year: number } {
  const label = source.chapter.replace(/,\s*(?:hlm\.|p\.).*$/, "");
  const name = /^(?:Bab|Chapter|Section)\b/.test(label) ? HANDBOOK : label;
  return { name, year: Number(name.match(/\b20\d\d\b/)?.[0] ?? 0) };
}

/** The sentences of an answer per book, newest book first. Empty unless it cites two books. */
export function rulesPerBook(answer: string, sources: SourceCitation[]) {
  const rules = new Map<string, { year: number; items: { index: number; text: string; source: SourceCitation }[] }>();
  attachCitations(answer, sources).forEach((segment, index) => {
    for (const ref of segment.refs) {
      const source = sources.find((s) => s.passage_idx === ref);
      if (!source) continue;
      const { name, year } = bookOf(source);
      if (!rules.has(name)) rules.set(name, { year, items: [] });
      const items = rules.get(name)!.items;
      if (!items.some((item) => item.index === index)) items.push({ index, text: segment.text.trim(), source });
    }
  });
  return rules.size < 2 ? [] : [...rules].map(([name, rule]) => ({ name, ...rule })).sort((a, b) => b.year - a.year);
}

/** The answer as plain text with the places it comes from, ready to paste. */
export function withSources(question: string, answer: string, sources: SourceCitation[]): string {
  const places = sources.map((s) => {
    const page = s.chapter.match(/(?:hlm\.|p\.)\s*[\d-]+/)?.[0].replace("p.", "hlm.");
    return `- ${bookOf(s).name}, ${[`pasal ${s.section_id.replace(/^[A-Z]+-/, "")} ${s.article}`, page].filter(Boolean).join(", ")}`;
  });
  return `${question}\n\n${answer.replace(MARKER, "")}\n\nSumber:\n${[...new Set(places)].join("\n")}`;
}

/** The first sentence that names a source. While text streams in, only a finished marker counts. */
export function firstCited(answer: string, sources: SourceCitation[], guess = false) {
  if (!sources.length || (!guess && !/\[\d+\]/.test(answer))) return null;
  const segments = attachCitations(answer, sources);
  const index = segments.findIndex((s) => s.refs.length > 0);
  const source = sources.find((s) => s.passage_idx === segments[index]?.refs[0]);
  return source ? { index, source, sentence: segments[index].text.trim() } : null;
}
