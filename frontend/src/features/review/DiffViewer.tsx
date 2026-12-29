/**
 * DiffViewer: the reviewed translation with every changed word under the marker
 * and the draft wording struck through. A change can go back to the draft, which
 * hands the text to the editor (nothing is saved until the reviewer saves).
 */

import { useMemo } from "react";
import { Undo2 } from "lucide-react";
import { computeWordDiff } from "./diff";

type Item = { kind: "equal"; text: string } | { kind: "hunk"; idx: number; removed: string; added: string };

function toItems(draft: string, reviewed: string): Item[] {
  const items: Item[] = [];
  let hunk = 0;
  for (const seg of computeWordDiff(draft, reviewed)) {
    const last = items[items.length - 1];
    if (seg.type === "equal") {
      items.push({ kind: "equal", text: seg.text });
    } else if (last?.kind === "hunk") {
      if (seg.type === "removed") last.removed += seg.text;
      else last.added += seg.text;
    } else {
      items.push({
        kind: "hunk",
        idx: hunk++,
        removed: seg.type === "removed" ? seg.text : "",
        added: seg.type === "added" ? seg.text : "",
      });
    }
  }
  return items;
}

export function DiffViewer({
  draft,
  reviewed,
  onRevertHunk,
}: {
  draft: string;
  reviewed: string;
  onRevertHunk?: (nextReviewedText: string) => void;
}) {
  const items = useMemo(() => toItems(draft, reviewed), [draft, reviewed]);
  const changes = items.filter((i) => i.kind === "hunk").length;

  function revert(idx: number) {
    onRevertHunk?.(items.map((it) => (it.kind === "equal" ? it.text : it.idx === idx ? it.removed : it.added)).join(""));
  }

  return (
    <div>
      <h4 className="review-column-title">
        Terjemahan Inggris <span className="font-normal text-slate-500">{changes ? `${changes} perubahan dari draf` : "tidak ada yang diubah"}</span>
      </h4>
      <p lang="en" className="review-text">
        {items.length === 0 && "Pasal ini kosong."}
        {items.map((it, i) =>
          it.kind === "equal" ? <span key={i}>{it.text}</span> : (
            <span key={i} className="group/hunk">
              {it.removed && <del className="text-slate-500">{it.removed}</del>}
              {it.added && <ins className="book-mark no-underline">{it.added}</ins>}
              {onRevertHunk && (
                <button type="button" onClick={() => revert(it.idx)} aria-label={`Kembalikan perubahan ${it.idx + 1} ke draf`}
                  title="Kembalikan ke kata-kata draf"
                  className="relative ml-1 inline-grid size-6 place-items-center rounded align-middle text-slate-400 transition-colors before:absolute before:-inset-2.5 hover:text-slate-900">
                  <Undo2 className="size-3.5" />
                </button>
              )}
            </span>
          ),
        )}
      </p>
    </div>
  );
}
