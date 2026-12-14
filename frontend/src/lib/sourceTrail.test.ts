import { describe, expect, it } from "vitest";
import { chunkBody, lineLabel, loadSourceLocator, traceSource } from "./sourceTrail";

describe("sourceTrail (Bab · Halaman · Baris locator)", () => {
  it("strips the chunk header", () => {
    expect(chunkBody("[Chapter 8 > Article 8.5] Title\n1. Text")).toBe("1. Text");
  });

  it("locates the KP class-hours rule on PDF page 69, lines 5-6 (checked against the PDF)", async () => {
    const data = await loadSourceLocator();
    const sec = data.sections["8.5"];
    const passage = "[Chapter 8 > Article 8.5] Implementation of Practical Work Class\n" + sec.sentences.map((s) => s.en).join(" ");
    const [hit] = traceSource(data, "8.5", passage, "attend the Practical Work class for three hours per week");
    expect(hit.section.chapter).toBe("8");
    expect(hit.sentence.page).toBe(69);
    expect(hit.sentence.printed).toBe(62);
    expect(lineLabel(hit.sentence)).toBe("baris 5–6");
    expect(hit.sentence.id).toContain("tiga jam per minggu");
  });

  it("weights numbers: the 60-credit KP prerequisite maps to §8.1", async () => {
    const data = await loadSourceLocator();
    const s81 = data.sections["8.1"];
    const [hit] = traceSource(data, "8.1", s81.sentences.map((s) => s.en).join(" "), "at least 60 credit units");
    expect(hit.sentence.id).toContain("60 SKS");
  });
});
