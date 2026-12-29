import { describe, expect, it } from "vitest";
import type { SourceCitation } from "../../api/types";
import { rulesPerBook, withSources, attachCitations } from "./citations";

const src = (passage_idx: number, text: string): SourceCitation => ({
  passage_idx,
  section_id: `${passage_idx}.1`,
  chapter: "Chapter",
  article: "Article",
  text,
});

const TI: SourceCitation = { passage_idx: 1, section_id: "8.4", chapter: "Bab 8, hlm. 61-62", article: "Bimbingan", text: "" };
const FTRC: SourceCitation = { passage_idx: 2, section_id: "FTRC-1.2", chapter: "Buku Panduan FTRC 2025, hlm. 18-20", article: "MBKM", text: "" };

describe("two books", () => {
  it("puts the newest book first, and only when both are cited", () => {
    const rules = rulesPerBook("Satu semester [1]. Paling lama dua semester [2].", [TI, FTRC]);
    expect(rules.map((r) => [r.year, r.items[0].text])).toEqual([[2025, "Paling lama dua semester."], [2024, "Satu semester."]]);
    expect(rulesPerBook("Satu semester [1].", [TI, FTRC])).toEqual([]);
  });

  it("copies the answer with its sources", () => {
    expect(withSources("Tanya?", "Minimal 8 kali [1].", [TI])).toBe(
      "Tanya?\n\nMinimal 8 kali.\n\nSumber:\n- Buku Panduan S1 Teknik Informatika 2024, pasal 8.4 Bimbingan, hlm. 61-62",
    );
  });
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
