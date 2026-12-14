/**
 * AnswerCard — cited academic answer on a solid crisp reading surface.
 *
 * Each sentence carries numbered chips linked to its source card.
 * Hover/focus a chip → its source card highlights and opens a floating glass quote preview.
 * Hover a source card → every inline chip citing it illuminates in sync.
 */

import { useMemo, useState } from "react";
import { ArrowUpRight, BookOpenText, Clock, Cpu, Gauge, SearchX, TriangleAlert } from "lucide-react";
import type { AskResponse, SourceCitation } from "../../api/types";
import { TokenBar } from "@/components/ui/token-meter";
import { usePresence } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { attachCitations } from "./citations";
import { SourceTrail } from "./SourceTrail";
import { TestVerdict } from "./TestVerdict";

/** "NOT_FOUND" followed by citations/punctuation: a refusal that breaks the output contract. */
const SOFT_REFUSAL = /^\W*NOT[_ ]FOUND\b/i;

const TINTS = [
  { chip: "bg-blue-50 text-blue-700 border-blue-200/90", on: "bg-blue-600 text-white dark:text-[var(--cta-fg)] border-blue-600", bar: "bg-blue-600", tile: "bg-blue-50 text-blue-700" },
  { chip: "bg-emerald-50 text-emerald-700 border-emerald-200/90", on: "bg-emerald-600 text-white dark:text-[var(--cta-fg)] border-emerald-600", bar: "bg-emerald-600", tile: "bg-emerald-50 text-emerald-700" },
  { chip: "bg-amber-50 text-amber-800 border-amber-200/90", on: "bg-amber-600 text-white dark:text-[var(--cta-fg)] border-amber-600", bar: "bg-amber-600", tile: "bg-amber-50 text-amber-800" },
  { chip: "bg-teal-50 text-teal-700 border-teal-200/90", on: "bg-teal-600 text-white dark:text-[var(--cta-fg)] border-teal-600", bar: "bg-teal-600", tile: "bg-teal-50 text-teal-700" },
  { chip: "bg-slate-100 text-slate-700 border-slate-300/80", on: "bg-slate-800 text-white dark:text-[var(--cta-fg)] border-slate-800", bar: "bg-slate-700", tile: "bg-slate-100 text-slate-700" },
  { chip: "bg-rose-50 text-rose-700 border-rose-200/90", on: "bg-rose-600 text-white dark:text-[var(--cta-fg)] border-rose-600", bar: "bg-rose-600", tile: "bg-rose-50 text-rose-700" },
];

export function AnswerCard({
  content,
  response,
  onOpenSource,
}: {
  content: string;
  response?: AskResponse;
  onOpenSource: (sectionId: string, text: string) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const sources = useMemo(() => response?.cited_sources ?? [], [response]);
  const tintOf = useMemo(() => {
    const map = new Map<number, (typeof TINTS)[number]>();
    sources.forEach((s, i) => map.set(s.passage_idx, TINTS[i % TINTS.length]));
    return map;
  }, [sources]);
  const segments = useMemo(() => attachCitations(content, sources), [content, sources]);

  const softRefusal = !response?.abstained && SOFT_REFUSAL.test(content.trim());
  if (response?.abstained || softRefusal) {
    return (
      <div className="space-y-2.5">
        <div className="frost relative overflow-hidden rounded-2xl rounded-tl-md px-5 py-4">
          <div aria-hidden className="absolute inset-y-0 left-0 w-1 bg-amber-500" />
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700">
              <SearchX className="size-4.5" />
            </span>
            <div>
              <p className="text-[15px] font-semibold text-slate-900">
                Jawabannya belum ditemukan di buku panduan.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                The regulation document does not contain information to answer this question.
              </p>
              {softRefusal && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                  <TriangleAlert className="size-3.5" /> Model menolak, tetapi menambahkan sitasi setelah NOT_FOUND —
                  melanggar kontrak format (kelas K6).
                </p>
              )}
            </div>
          </div>
        </div>
        {response && response.mode !== "handbook" && <TestVerdict question={response.question} model={response.model} precision={response.precision} />}
        {response && <ResponseMeta res={response} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="frost rounded-2xl rounded-tl-md px-5 py-4 text-[15px] leading-[1.7] whitespace-pre-wrap text-slate-800">
        {segments.map((seg, i) => (
          <span key={i}>
            {seg.text.trimEnd()}
            {seg.refs.map((n) => {
              const tint = tintOf.get(n) ?? TINTS[0];
              const lit = active === n;
              return (
                <button
                  key={n}
                  type="button"
                  onMouseEnter={() => setActive(n)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(n)}
                  onBlur={() => setActive(null)}
                  onClick={() => {
                    const s = sources.find((x) => x.passage_idx === n);
                    if (s) onOpenSource(s.section_id, s.text);
                  }}
                  aria-label={`Sumber ${n}`}
                  className={cn(
                    "mx-0.5 inline-grid h-[18px] min-w-[18px] -translate-y-px place-items-center rounded-md border px-1 align-middle font-mono text-[10px] leading-none font-bold transition-colors duration-[var(--dur-quick)] ease-standard",
                    lit ? tint.on : tint.chip,
                  )}
                >
                  {n}
                </button>
              );
            })}
            {seg.text.slice(seg.text.trimEnd().length)}
          </span>
        ))}
      </div>

      {sources.length > 0 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {sources.map((src, i) => (
            <SourceCard
              key={`${src.passage_idx}-${src.section_id}`}
              src={src}
              tint={TINTS[i % TINTS.length]}
              lit={active === src.passage_idx}
              onHover={(on) => setActive(on ? src.passage_idx : null)}
              onOpen={() => onOpenSource(src.section_id, src.text)}
            />
          ))}
        </div>
      )}

      {sources.length > 0 && <SourceTrail sources={sources} answer={content} onOpenSource={onOpenSource} />}

      {response && response.mode !== "handbook" && <TestVerdict question={response.question} model={response.model} precision={response.precision} />}

      {response && <ResponseMeta res={response} />}
    </div>
  );
}

function SourceCard({
  src,
  tint,
  lit,
  onHover,
  onOpen,
}: {
  src: SourceCitation;
  tint: (typeof TINTS)[number];
  lit: boolean;
  onHover: (on: boolean) => void;
  onOpen: () => void;
}) {
  const showPreview = usePresence(lit, 150);

  return (
    <div className="relative" onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      <button
        type="button"
        onClick={onOpen}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        title={`${src.chapter} › ${src.article}`}
        className={cn(
          "frost group flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition-[translate,scale,border-color] duration-[var(--dur-base)] ease-out enabled:active:scale-[0.985] active:duration-[var(--dur-micro)]",
          lit && "-translate-y-0.5 border-[var(--edge-strong)]",
        )}
      >
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-bold", tint.tile)}>
          {src.passage_idx}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-slate-900">
            [{src.passage_idx}] {src.article}
          </span>
          <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
            <BookOpenText className="size-3 shrink-0" />
            {src.chapter} · §{src.section_id}
          </span>
        </span>
        <ArrowUpRight className="size-3.5 shrink-0 text-slate-400 transition-[translate,color] duration-[var(--dur-base)] ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-900" />
      </button>

      {showPreview && (
        <div
          data-state={lit ? "open" : "closed"}
          className="overlay-surface pointer-events-none absolute bottom-full left-0 z-30 mb-2 w-full origin-bottom"
        >
          <blockquote className="glass rounded-xl p-3 text-xs leading-relaxed text-slate-700">
            <span className={cn("mb-1.5 block h-0.5 w-7 rounded-full", tint.bar)} />
            <span className="line-clamp-5">{src.text}</span>
          </blockquote>
        </div>
      )}
    </div>
  );
}

function ResponseMeta({ res }: { res: AskResponse }) {
  if (res.mode === "handbook") {
    return (
      <p className="flex items-center gap-1.5 px-1 text-xs text-slate-500">
        <BookOpenText className="size-3.5 shrink-0" /> Buku panduan lokal · Rekaman model tidak tersedia.
      </p>
    );
  }

  return (
    <div className="space-y-1.5 px-1">
      {!res.format_ok && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
          <TriangleAlert className="size-3.5" /> Output format did not match the expected contract.
        </p>
      )}
      {res.error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
          <TriangleAlert className="size-3.5" /> {res.error.code}: {res.error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums">
        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
          <Cpu className="size-3" /> {res.model} · {res.precision}
        </span>
        <span className="inline-flex items-center gap-1 font-mono">
          <Clock className="size-3" /> {res.latency_s.toFixed(2)}s
        </span>
        <span className="inline-flex items-center gap-1 font-mono">
          {res.tokens_in} in / {res.tokens_out} out
        </span>
        {!res.abstained && res.answer_text && (
          <span className="inline-flex items-center gap-1" title="Panjang jawaban (kata)">
            {res.answer_text.trim().split(/\s+/).length} kata
          </span>
        )}
        {res.peak_vram_mb != null && (
          <span className="inline-flex items-center gap-1 font-mono">
            <Gauge className="size-3" /> {res.peak_vram_mb} MB VRAM
          </span>
        )}
        <TokenBar input={res.tokens_in} output={res.tokens_out} className="w-24" />
      </div>
    </div>
  );
}
