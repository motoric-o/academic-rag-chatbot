import { describe, expect, it } from "vitest";
import type { SourceCitation } from "../../api/types";
import { attachCitations } from "./citations";

const src = (passage_idx: number, text: string): SourceCitation => ({
  passage_idx,
  section_id: `${passage_idx}.1`,
  chapter: "Chapter",
  article: "Article",
  text,
});

describe("attachCitations", () => {
  it("uses explicit [n] markers and strips them from the text", () => {
    const segs = attachCitations("Leave lasts three terms [1]. GPA must be 2.0 [2].", [
      src(1, "x"),
      src(2, "y"),
    ]);
    expect(segs.map((s) => s.refs)).toEqual([[1], [2]]);
    expect(segs.map((s) => s.text).join("")).toBe("Leave lasts three terms. GPA must be 2.0.");
  });

  it("links sentences by lexical overlap and keeps decimals in one sentence", () => {
    const segs = attachCitations(
      "Minimum cumulative GPA is 2.0 for practical work. Parking is free.",
      [src(1, "The minimum cumulative GPA for practical work is 2.0."), src(2, "Library hours")],
    );
    expect(segs).toHaveLength(2);
    expect(segs[0].refs).toEqual([1]);
    expect(segs[1].refs).toEqual([]);
  });

  it("does not split after abbreviations like 'No.' before a number", () => {
    const segs = attachCitations("Accredited via Decree No. 069/SK/2023. Valid five years.", [src(1, "x")]);
    expect(segs[0].text).toBe("Accredited via Decree No. 069/SK/2023. ");
  });

  it("falls back to the last sentence when nothing overlaps", () => {
    const segs = attachCitations("Unrelated wording here. Still nothing.", [src(3, "academic leave")]);
    expect(segs.at(-1)?.refs).toEqual([3]);
  });
});
