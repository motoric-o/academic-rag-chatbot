import { expect, it } from "vitest";
import corpus from "../../../data/source_id/corpus.json";
import examples from "./examples.json";

const plain = (text: string) => text.replace(/\s+/g, " ");

it.each(examples)("quotes the handbook word for word: $question", ({ section, quotes }) => {
  const text = plain(corpus.sections.find((s) => s.section_id === section)?.text ?? "");
  for (const quote of quotes) expect(text).toContain(quote);
});
