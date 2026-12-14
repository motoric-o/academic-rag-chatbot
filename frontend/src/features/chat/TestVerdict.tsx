/**
 * TestVerdict — when the asked question is one of the 110 locked TEST questions,
 * show how THIS model scored on it in the Week 4 evaluation (answer class K1–K11,
 * key-fact recall, answer length) next to the gold answer, so a reviewer sees at a
 * glance whether the replayed answer is right, partial, or a refusal.
 *
 * Owner: Member D (Week 4).
 */

import { useState } from "react";
import { ChevronDown, FlaskConical } from "lucide-react";
import { CLASS_TONE, CODE_TO_CLASS, QTYPE_LABEL, W4, findTestQuestion, systemKeyFor, systemLabel } from "../../data/week4";
import { cn } from "@/lib/utils";

export function TestVerdict({ question, model, precision }: { question: string; model: string; precision: string }) {
  const [open, setOpen] = useState(false);
  const q = findTestQuestion(question);
  const key = systemKeyFor(model, precision);
  if (!q || !key) return null;
  const cell = q.systems[key];
  const sys = W4.systems.find((s) => s.key === key);
  if (!cell || !sys) return null;
  const cls = CODE_TO_CLASS[cell.c];
  const def = W4.classes[cls];

  return (
    <div className="frost rounded-2xl px-3.5 py-2.5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-2 text-left text-[11.5px]"
      >
        <FlaskConical className="size-3.5 text-slate-500" />
        <span className="font-semibold text-slate-700">Hasil uji {q.qid}</span>
        <span className="text-slate-400">· {QTYPE_LABEL[q.type] ?? q.type} · {systemLabel(sys)}</span>
        <span className={cn("rounded-md px-1.5 py-px font-semibold ring-1", CLASS_TONE[cls].chip)}>
          {def.code} {def.label_id}
        </span>
        {cell.sr != null && <span className="text-slate-500">fakta kunci {Math.round(cell.sr * 100)}%</span>}
        {cell.w > 0 && <span className="text-slate-500">· {cell.w} kata</span>}
        <ChevronDown className={cn("ml-auto size-3.5 text-slate-400 transition-transform duration-[var(--dur-base)] ease-out", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 space-y-1.5 border-t border-[var(--edge)] pt-2 text-[12.5px] leading-relaxed">
          <p className="text-slate-500">{def.desc_id}</p>
          <p>
            <span className="font-semibold text-slate-700">Jawaban gold: </span>
            <span className="text-slate-700">{q.gold}</span>
          </p>
          {q.goldSections.length > 0 && (
            <p className="text-slate-500">Pasal gold: {q.goldSections.map((s) => `§${s}`).join(", ")}</p>
          )}
          <p className="text-[11px] text-slate-400">
            Kelas mayoritas dari 3 ulangan pada test split terkunci (110 soal). Sumber: results/week4_eval_d.
          </p>
        </div>
      )}
    </div>
  );
}
