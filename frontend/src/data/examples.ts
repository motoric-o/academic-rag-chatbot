/** Example questions with the exact handbook lines that answer them. A test compares them with the corpus. */

import type { AskResponse } from "../api/types";
import examples from "./examples.json";

export const EXAMPLE_QUESTIONS = examples.map((e) => e.question);

export const sectionOf = (question: string) => examples.find((e) => e.question === question)?.section;

/** Without a connected model, an example is still answered by quoting the handbook word for word. */
export function quoteExample(question: string, res: AskResponse): AskResponse {
  const example = res.mode === "evidence" ? examples.find((e) => e.question === question) : undefined;
  const source = res.cited_sources.find((s) => s.section_id === example?.section);
  if (!example || !source) return res;
  const answer_text = example.quotes.map((quote) => quote.replace(/\.?$/, (end) => ` [${source.passage_idx}]${end}`)).join("\n");
  // A missing model is expected in a demonstration. Any other fault stays visible under the quote.
  const error = res.error?.code === "MODEL_NOT_CONFIGURED" ? null : res.error;
  return { ...res, mode: "quote", answer_text, cited_sources: [source], error };
}

/** Next questions on the same section, then on the same chapter. Each has an answer in the book. */
export function followUps(section: string, asked: string[]): string[] {
  const left = examples.filter((e) => !asked.includes(e.question));
  const chapter = (id: string) => id.split(".")[0];
  return [
    ...left.filter((e) => e.section === section),
    ...left.filter((e) => e.section !== section && chapter(e.section) === chapter(section)),
  ].slice(0, 2).map((e) => e.question);
}
