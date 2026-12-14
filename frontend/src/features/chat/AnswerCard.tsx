/**
 * AnswerCard — cited answer (21st.dev cited-answer-chat-input + source-citation-rail).
 *
 * Each sentence carries numbered chips tinted like its source card.
 * Hover/focus a chip → its source card lifts and previews the quote.
 * Hover a source card → every chip citing it lights up.
 */

import { useMemo, useState } from "react";
import { ArrowUpRight, BookOpenText, Clock, Cpu, Gauge, SearchX, TriangleAlert } from "lucide-react";
import type { AskResponse, SourceCitation } from "../../api/types";
import { TokenBar } from "@/components/ui/token-meter";
import { cn } from "@/lib/utils";
import { attachCitations } from "./citations";
import { SourceTrail } from "./SourceTrail";
import { TestVerdict } from "./TestVerdict";

/** "NOT_FOUND" followed by citations/punctuation: a refusal that breaks the output contract. */
const SOFT_REFUSAL = /^\W*NOT[_ ]FOUND\b/i;

const TINTS = [
  { chip: "bg-sky-100 text-sky-700 ring-sky-300", on: "bg-sky-500 text-white ring-sky-500", bar: "bg-sky-400", tile: "bg-sky-100 text-sky-700" },
  { chip: "bg-violet-100 text-violet-700 ring-violet-300", on: "bg-violet-500 text-white ring-violet-500", bar: "bg-violet-400", tile: "bg-violet-100 text-violet-700" },
  { chip: "bg-emerald-100 text-emerald-700 ring-emerald-300", on: "bg-emerald-500 text-white ring-emerald-500", bar: "bg-emerald-400", tile: "bg-emerald-100 text-emerald-700" },
  { chip: "bg-amber-100 text-amber-800 ring-amber-300", on: "bg-amber-500 text-white ring-amber-500", bar: "bg-amber-400", tile: "bg-amber-100 text-amber-800" },
  { chip: "bg-rose-100 text-rose-700 ring-rose-300", on: "bg-rose-500 text-white ring-rose-500", bar: "bg-rose-400", tile: "bg-rose-100 text-rose-700" },
  { chip: "bg-teal-100 text-teal-700 ring-teal-300", on: "bg-teal-500 text-white ring-teal-500", bar: "bg-teal-400", tile: "bg-teal-100 text-teal-700" },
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
      <div className="space-y-2">
      <div className="frost relative overflow-hidden rounded-2xl rounded-tl-md px-5 py-4">
        <div aria-hidden className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-amber-300 to-amber-500" />
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-600">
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
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-violet-100 px-2 py-1 text-xs font-medium text-violet-800">
                <TriangleAlert className="size-3.5" /> Model menolak, tetapi menambahkan sitasi setelah NOT_FOUND —
                melanggar kontrak format (kelas K6).
              </p>
            )}
          </div>
        </div>
      </div>
      {response && <TestVerdict question={response.question} model={response.model} precision={response.precision} />}
      {response && <ResponseMeta res={response} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="frost rounded-2xl rounded-tl-md px-5 py-4 text-[15px] leading-7 whitespace-pre-wrap text-slate-800">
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
                    "mx-0.5 inline-grid h-[18px] min-w-[18px] -translate-y-px place-items-center rounded-md px-1 align-middle font-mono text-[10px] leading-none font-bold ring-1 transition-[background-color,color,box-shadow] duration-300 ease-soft",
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
        <div className="grid grid-cols-2 gap-2">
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

      {response && <TestVerdict question={response.question} model={response.model} precision={response.precision} />}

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
  return (
    <div className="relative" onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)}>
      <button
        type="button"
        onClick={onOpen}
        onFocus={() => onHover(true)}
        onBlur={() => onHover(false)}
        title={`${src.chapter} › ${src.article}`}
        className={cn(
          "frost group flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition-[transform,box-shadow] duration-300 ease-glide",
          lit && "-translate-y-0.5 shadow-[inset_0_1px_0_var(--hl),0_0_0_1px_rgb(96_128_178/0.22),0_16px_32px_-18px_rgb(30_64_120/0.45)]",
        )}
      >
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg font-mono text-[11px] font-bold", tint.tile)}>
          {src.passage_idx}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-slate-800">[{src.passage_idx}] {src.article}</span>
          <span className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
            <BookOpenText className="size-3 shrink-0" />
            {src.chapter} · §{src.section_id}
          </span>
        </span>
        <ArrowUpRight className="size-3.5 shrink-0 text-slate-400 transition-[transform,color] duration-300 ease-glide group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue-600" />
      </button>

      {lit && (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-full animate-pop">
          <blockquote className="glass rounded-xl p-3 text-xs leading-relaxed text-slate-600">
            <span className={cn("mb-1.5 block h-0.5 w-8 rounded-full", tint.bar)} />
            <span className="line-clamp-5">{src.text}</span>
          </blockquote>
        </div>
      )}
    </div>
  );
}

function ResponseMeta({ res }: { res: AskResponse }) {
  return (
    <div className="space-y-2 px-1">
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
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1 font-medium text-slate-600">
          <Cpu className="size-3" /> {res.model} · {res.precision}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3" /> {res.latency_s.toFixed(2)}s
        </span>
        <span className="inline-flex items-center gap-1">
          {res.tokens_in} in / {res.tokens_out} out
        </span>
        {!res.abstained && res.answer_text && (
          <span className="inline-flex items-center gap-1" title="Panjang jawaban (kata)">
            {res.answer_text.trim().split(/\s+/).length} kata
          </span>
        )}
        {res.peak_vram_mb != null && (
          <span className="inline-flex items-center gap-1">
            <Gauge className="size-3" /> {res.peak_vram_mb} MB VRAM
          </span>
        )}
        <TokenBar input={res.tokens_in} output={res.tokens_out} className="w-28" />
      </div>
    </div>
  );
}
