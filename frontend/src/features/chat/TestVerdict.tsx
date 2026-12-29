/**
 * TestVerdict — when the asked question is one of the 110 locked TEST questions,
 * show how THIS model scored on it in the Week 4 evaluation (answer class K1–K11,
 * key-fact recall, answer length) next to the gold answer, so a reviewer sees at a
 * glance whether the replayed answer is right, partial, or a refusal.
 *
 * Owner: Member D (Week 4).
 */

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { MARK_LABEL, OUTCOME, W4, findTestQuestion, markOf, systemKeyFor, systemLabel } from "../../data/week4";
import { cn } from "@/lib/utils";

export function TestVerdict({ question, model, precision }: { question: string; model: string; precision: string }) {
  const [open, setOpen] = useState(false);
  const q = findTestQuestion(question);
  const key = systemKeyFor(model, precision);
  if (!q || !key) return null;
  const cell = q.systems[key];
  const sys = W4.systems.find((s) => s.key === key);
  if (!cell || !sys) return null;
  const mark = markOf(q, key);

  return (
    <div className="border-t border-[var(--edge)] text-[15px]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-slate-600"
      >
        <i data-mark={mark} className="sheet-cell" aria-hidden />
        <span className="flex-1">Saat diuji, jawaban {systemLabel(sys)} dinilai <b className="font-semibold text-slate-900">{MARK_LABEL[mark].toLowerCase()}</b></span>
        <ChevronDown className={cn("size-4 shrink-0 text-slate-400 transition-transform duration-[var(--dur-base)] ease-out", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-2 pb-4 leading-relaxed text-slate-700">
          <p>{OUTCOME[cell.c]}</p>
          <p>
            <span className="block text-[14px] text-slate-500">Jawaban yang seharusnya</span>
            {q.answerable ? q.gold : "Model mengakui bahwa hal ini tidak dibahas di buku panduan."}
          </p>
        </div>
      )}
    </div>
  );
}
