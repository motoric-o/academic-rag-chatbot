import { describe, expect, it } from "vitest";
import { matchPages, zoomPath, type BookInfo } from "./deskEngine";
import { firstCited } from "./citations";

const BOOK: BookInfo = {
  id: "TI", name: "Buku", sections: {}, titles: [], sizes: Array.from({ length: 20 }, () => [595, 842]),
  words: { cuti: [3, 4], mahasiswa: [1, 2, 3, 4, 5, 6, 7, 8, 9], syarat: [9] },
};

describe("page desk", () => {
  it("starts and ends the zoom exactly at both cameras", () => {
    const from = { x: 6, y: 8, w: 14 };
    for (const to of [{ x: 2, y: 15, w: 1 }, { x: 6, y: 8, w: 1 }, { x: 6, y: 8, w: 30 }, { x: 9, y: 8, w: 14 }]) {
      const path = zoomPath(from, to);
      for (const [s, camera] of [[0, from], [path.length, to]] as const) {
        const at = path.at(s);
        expect(at.x).toBeCloseTo(camera.x, 6);
        expect(at.y).toBeCloseTo(camera.y, 6);
        expect(at.w).toBeCloseTo(camera.w, 6);
      }
    }
  });

  it("lights the pages with the rare word, also while it is being typed", () => {
    expect([...matchPages("cuti mahasiswa", [BOOK]).keys()].sort()).toEqual(["TI/3", "TI/4"]);
    expect([...matchPages("syaratnya", [BOOK]).keys()]).toEqual(["TI/9"]);
    expect([...matchPages("sya", [BOOK]).keys()]).toEqual(["TI/9"]);
    expect(matchPages("", [BOOK]).size).toBe(0);
    expect(matchPages("constructor", [BOOK]).size).toBe(0);
  });

  it("points at the first sentence with a finished marker", () => {
    const source = { passage_idx: 2, section_id: "8.4", chapter: "Bab 8, hlm. 68", article: "Bimbingan", text: "8 kali" };
    expect(firstCited("Minimal 8 kali [2", [source])).toBeNull();
    expect(firstCited("Ini aturannya. Minimal 8 kali [2].", [source])).toMatchObject({ index: 1, source });
  });
});
