/**
 * DiffViewer — word-level Draft → Reviewed diff (21st.dev diff-viewer / ai-diff).
 * Unified or split view; each change hunk can be reverted to the draft wording,
 * which hands the resulting text to the editor (nothing is saved until the
 * reviewer presses Save).
 */

import { useMemo, useState } from "react";
import { Columns2, Rows2, Undo2 } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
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

const wordCount = (s: string) => s.match(/\S+/g)?.length ?? 0;

export function DiffViewer({
  draft,
  reviewed,
  onRevertHunk,
}: {
  draft: string;
  reviewed: string;
  onRevertHunk?: (nextReviewedText: string) => void;
}) {
  const [layout, setLayout] = useState<"unified" | "split">("unified");
  const items = useMemo(() => toItems(draft, reviewed), [draft, reviewed]);
  const hunks = items.filter((i): i is Extract<Item, { kind: "hunk" }> => i.kind === "hunk");
  const removedWords = hunks.reduce((n, h) => n + wordCount(h.removed), 0);
  const addedWords = hunks.reduce((n, h) => n + wordCount(h.added), 0);

  function revert(idx: number) {
    const text = items
      .map((it) => (it.kind === "equal" ? it.text : it.idx === idx ? it.removed : it.added))
      .join("");
    onRevertHunk?.(text);
  }

  const mono = "font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-800";
  const del = "rounded bg-rose-100 px-0.5 text-rose-800 line-through decoration-rose-400/70";
  const ins = "rounded bg-emerald-100 px-0.5 text-emerald-900 no-underline";

  return (
    <div className="frost rounded-3xl p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="eyebrow">English Diff (Draft → Reviewed)</h4>
          <p className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
            <span className="font-semibold text-emerald-700">+{addedWords} kata</span>
            <span className="font-semibold text-rose-700">−{removedWords} kata</span>
            <span>{hunks.length} perubahan</span>
          </p>
        </div>
        <Segmented
          size="xs"
          ariaLabel="Tata letak diff"
          value={layout}
          onChange={setLayout}
          options={[
            { value: "unified", label: "Unified", icon: <Rows2 /> },
            { value: "split", label: "Split", icon: <Columns2 /> },
          ]}
        />
      </div>

      {items.length === 0 ? (
        <span className="text-xs text-slate-400">(empty section)</span>
      ) : layout === "unified" ? (
        <div className={`${mono}`}>
          {items.map((it, i) =>
            it.kind === "equal" ? (
              <span key={i}>{it.text}</span>
            ) : (
              <span
                key={i}
                className="group/hunk relative rounded-md transition-colors duration-200 hover:bg-slate-900/[0.04]"
              >
                {it.removed && <del className={del}>{it.removed}</del>}
                {it.added && <ins className={ins}>{it.added}</ins>}
                {onRevertHunk && (
                  <button
                    type="button"
                    onClick={() => revert(it.idx)}
                    aria-label={`Kembalikan perubahan ${it.idx + 1} ke draft`}
                    title="Kembalikan ke kata-kata draft (buka di editor)"
                    className="ml-0.5 inline-grid size-4 translate-y-0.5 place-items-center rounded bg-surface align-baseline text-slate-500 opacity-0 shadow-[0_0_0_1px_rgb(96_128_178/0.25)] transition-opacity duration-200 group-hover/hunk:opacity-100 hover:text-blue-700 focus-visible:opacity-100"
                  >
                    <Undo2 className="size-3" />
                  </button>
                )}
              </span>
            ),
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="frost-inset rounded-2xl p-3">
            <p className="mb-1.5 text-[10px] font-semibold tracking-wide text-rose-600 uppercase">Draft</p>
            <div className={mono}>
              {items.map((it, i) =>
                it.kind === "equal" ? (
                  <span key={i}>{it.text}</span>
                ) : (
                  it.removed && (
                    <del key={i} className={del}>
                      {it.removed}
                    </del>
                  )
                ),
              )}
            </div>
          </div>
          <div className="frost-inset rounded-2xl p-3">
            <p className="mb-1.5 text-[10px] font-semibold tracking-wide text-emerald-700 uppercase">Reviewed</p>
            <div className={mono}>
              {items.map((it, i) =>
                it.kind === "equal" ? (
                  <span key={i}>{it.text}</span>
                ) : (
                  it.added && (
                    <ins key={i} className={ins}>
                      {it.added}
                    </ins>
                  )
                ),
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
