/**
 * Token meters — prompt token budget ring and segmented bar.
 *
 * PROMPT_TOKEN_BUDGET mirrors configs/retrieval.yaml → prompt_token_budget.
 * ponytail: hard-coded copy of the config value; read it from /api/models or a
 * config endpoint once the backend exposes it.
 */

import { cn } from "@/lib/utils";

export const PROMPT_TOKEN_BUDGET = 2500;

const fmt = (n: number) => n.toLocaleString("en-US");

function tone(ratio: number) {
  if (ratio >= 1) return { stroke: "var(--color-rose-600)", text: "text-rose-600", label: "Melebihi batas" };
  if (ratio >= 0.8) return { stroke: "var(--color-amber-600)", text: "text-amber-600", label: "Hampir penuh" };
  return { stroke: "var(--color-blue-600)", text: "text-blue-700", label: "Aman" };
}

/** Ring that fills toward the prompt budget; hue shifts, size never changes. */
export function ContextRing({
  input,
  output,
  budget = PROMPT_TOKEN_BUDGET,
}: {
  input: number;
  output: number;
  budget?: number;
}) {
  const ratio = input / budget;
  const r = 9.5;
  const c = 2 * Math.PI * r;
  const t = tone(ratio);

  return (
    <div className="group inline-flex @lg/dock:relative">
      <button
        type="button"
        aria-label={`Kapasitas konteks: ${fmt(input)} dari ${fmt(budget)} token`}
        className="inline-flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium text-slate-500 transition-colors duration-[var(--dur-quick)] hover:bg-[var(--inset-bg)] hover:text-slate-900"
      >
        <svg viewBox="0 0 24 24" className="size-4.5 -rotate-90" aria-hidden>
          <circle cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeOpacity="0.16" strokeWidth="2.75" />
          <circle
            cx="12"
            cy="12"
            r={r}
            fill="none"
            stroke={t.stroke}
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - Math.min(ratio, 1))}
            style={{ transition: "stroke-dashoffset 400ms var(--ease-out), stroke 220ms var(--ease-standard)" }}
          />
        </svg>
        <span className="font-mono tabular-nums">{Math.round(ratio * 100)}%</span>
      </button>

      <div className="pop-hint right-0 bottom-full mb-2 w-60">
        <div className="glass rounded-xl p-3 text-xs text-slate-600">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">Kapasitas konteks</span>
            <span className={cn("font-semibold", t.text)}>{t.label}</span>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-500">
            Seberapa penuh ruang baca model pada jawaban terakhir.
          </p>
          <dl className="mt-2.5 space-y-1.5">
            <Row dot="bg-blue-600" label="Pertanyaan + kutipan" value={fmt(input)} />
            <Row dot="bg-slate-400" label="Jawaban model" value={fmt(output)} />
            <Row dot="bg-slate-300" label="Batas prompt" value={fmt(budget)} />
          </dl>
        </div>
      </div>
    </div>
  );
}

function Row({ dot, label, value }: { dot: string; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-1.5">
        <span className={cn("size-2 rounded-full", dot)} />
        {label}
      </dt>
      <dd className="font-mono text-slate-800 tabular-nums">{value}</dd>
    </div>
  );
}

/** Segmented bar: prompt tokens vs. output tokens against the prompt budget. */
export function TokenBar({
  input,
  output,
  budget = PROMPT_TOKEN_BUDGET,
  className,
}: {
  input: number;
  output: number;
  budget?: number;
  className?: string;
}) {
  const scale = Math.max(budget, input + output);
  const inPct = (input / scale) * 100;
  const outPct = (output / scale) * 100;
  const budgetPct = (budget / scale) * 100;
  const left = Math.max(0, budget - input);

  return (
    <div className={cn("group relative", className)}>
      <div
        className="frost-inset relative h-1.5 w-full overflow-hidden rounded-full"
        role="img"
        aria-label={`${fmt(input)} token masuk, ${fmt(output)} token keluar, batas ${fmt(budget)}`}
      >
        <div className="absolute inset-0 flex origin-left animate-reveal-x">
          <span className="h-full bg-blue-600" style={{ width: `${inPct}%` }} />
          <span className="h-full bg-slate-400" style={{ width: `${outPct}%` }} />
        </div>
        {budgetPct < 100 && (
          <span className="absolute inset-y-0 w-px bg-rose-500/80" style={{ left: `${budgetPct}%` }} />
        )}
      </div>

      <div className="pop-hint bottom-full left-0 mb-2 w-52">
        <div className="glass rounded-xl p-2.5 text-[11px] text-slate-600">
          <dl className="space-y-1">
            <Row dot="bg-blue-600" label="Masuk (prompt)" value={fmt(input)} />
            <Row dot="bg-slate-400" label="Keluar (jawaban)" value={fmt(output)} />
            <Row dot="bg-slate-300" label="Sisa batas prompt" value={fmt(left)} />
          </dl>
        </div>
      </div>
    </div>
  );
}
