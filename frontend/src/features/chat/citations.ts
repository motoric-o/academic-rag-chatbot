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
