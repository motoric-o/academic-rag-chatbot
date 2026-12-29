/** Leafs through one book like a thumb along its edge: a line per page, longer where a chapter
 *  begins, yellow where the current question was found. Underneath it is a plain range input. */

import { useMemo } from "react";
import type { BookInfo } from "./deskEngine";

interface Props {
  book: BookInfo;
  page: number;
  /** Pages that matter for the question. */
  lit: number[];
  label: string;
  onLeaf: (page: number) => void;
}

const lines = (pages: Iterable<number>, top: number) => [...pages].map((n) => `M${n} ${top}V24`).join("");

export function PageRuler({ book, page, lit, label, onLeaf }: Props) {
  const last = book.sizes.length;
  const marks = useMemo(() => ({
    pages: lines(Array.from({ length: last }, (_, i) => i + 1), 16),
    chapters: lines(new Set(Object.entries(book.sections).filter(([id]) => !id.includes(".")).map(([, [first]]) => first)), 9),
  }), [book, last]);

  return (
    <div className="page-ruler">
      <svg viewBox={`1 0 ${last - 1} 24`} preserveAspectRatio="none" aria-hidden="true">
        <path d={marks.pages} />
        <path d={marks.chapters} data-kind="chapter" />
        <path d={lines(lit, 2)} data-kind="lit" />
      </svg>
      <input type="range" min={1} max={last} value={page} aria-label="Geser untuk membalik halaman" aria-valuetext={label}
        onChange={(e) => onLeaf(Number(e.target.value))} />
    </div>
  );
}
