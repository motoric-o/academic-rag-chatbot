/**
 * AnswerCard: the answer as reading text. Every cited sentence points at its handbook page;
 * the lit one is the sentence whose page is open on the desk.
 */

import { useMemo, useState } from "react";
import { Check, Copy, TriangleAlert } from "lucide-react";
import type { SourceCitation } from "../../api/types";
import type { LiveAnswer } from "../../api/chatStream";
import { cn } from "@/lib/utils";
import { attachCitations, rulesPerBook, withSources } from "./citations";
import { SourceTrail } from "./SourceTrail";
import { TestVerdict } from "./TestVerdict";

/** "NOT_FOUND" followed by citations/punctuation: a refusal that breaks the output contract. */
const SOFT_REFUSAL = /^\W*NOT[_ ]FOUND\b/i;

const pageOf = (source: SourceCitation) =>
  source.chapter.match(/(?:hlm\.|p\.)\s*[\d-]+/)?.[0].replace("p.", "hlm.") ?? `pasal ${source.section_id}`;

export function AnswerCard({
  content,
  response,
  streaming = false,
  streamedSources,
  active,
  onShow,
  onOpenSource,
}: {
  content: string;
  response?: LiveAnswer;
  /** Text is still arriving. */
  streaming?: boolean;
  streamedSources?: SourceCitation[];
  /** The sentence whose page is on the desk. */
  active: number | null;
  onShow: (index: number, source: SourceCitation, sentence: string) => void;
  onOpenSource: (sectionId: string, text: string) => void;
}) {
  const sources = useMemo(() => response?.cited_sources ?? streamedSources ?? [], [response, streamedSources]);
  const segments = useMemo(() => {
    // Sources are only guessed from the wording for complete, recorded answers.
    const guess = !streaming && response?.mode !== "live";
    return guess || /\[\d+\]/.test(content) ? attachCitations(content, sources) : [{ text: content, refs: [] }];
  }, [content, sources, streaming, response]);

  const rules = useMemo(
    () => (response?.mode === "live" ? rulesPerBook(content, sources) : []),
    [response, content, sources],
  );

  if (response?.mode === "notice") {
    return (
      <p className="font-editorial text-[clamp(1.375rem,5.4cqi,1.75rem)] leading-[1.35] text-pretty text-slate-900">{content}</p>
    );
  }

  const softRefusal = !response?.abstained && SOFT_REFUSAL.test(content.trim());
  if (response?.abstained || softRefusal) {
    return (
      <div className="space-y-3">
        <p className="font-editorial text-[clamp(1.375rem,5.4cqi,1.75rem)] leading-[1.35] text-slate-900">
          Jawabannya belum ditemukan di buku panduan.
        </p>
        <p className="text-[15px] text-slate-500">Coba gunakan istilah lain atau telusuri pasal terkait.</p>
        {softRefusal && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
            <TriangleAlert className="size-3.5 shrink-0" /> Model mengakui tidak menemukan jawabannya, tetapi tetap menyebut sumber.
          </p>
        )}
        {response?.mode === "replay" && (
          <TestVerdict question={response.question} model={response.model} precision={response.precision} />
        )}
        {response && <ResponseMeta res={response} />}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {response?.mode === "evidence" && <ResponseMeta res={response} />}
      {content && (
        <div
          aria-busy={streaming || undefined}
          className="font-editorial text-[clamp(1.375rem,5.4cqi,1.75rem)] leading-[1.38] tracking-[-0.008em] whitespace-pre-wrap text-slate-900"
        >
          {segments.map((seg, i) => {
            const cited = seg.refs.flatMap((n) => sources.find((s) => s.passage_idx === n) ?? []);
            const sentence = seg.text.trim();
            const lit = active === i;
            const at = sentence.lastIndexOf(" ") + 1;
            if (!sentence) return null;
            return (
              // The page label is the real button. The sentence is only a larger target for the mouse.
              <p
                key={i}
                data-lit={lit || undefined}
                className={cn(
                  "py-1.5 transition-colors duration-[var(--dur-base)]",
                  cited.length > 0 && "cursor-pointer",
                  active !== null && !lit && !streaming && "text-slate-500 hover:text-slate-900",
                )}
                onClick={cited.length ? () => onShow(i, cited[0], sentence) : undefined}
              >
                <span>{sentence.slice(0, at)}</span>
                {/* The label stays on the same line as the last word. */}
                <span className="whitespace-nowrap">
                  {sentence.slice(at)}
                  {cited.map((source) => (
                    <button
                      key={source.passage_idx}
                      type="button"
                      className="page-ref"
                      aria-label={`Sumber ${source.passage_idx}`}
                      title={`${source.article}, ${source.chapter}`}
                      onClick={(e) => { e.stopPropagation(); onShow(i, source, sentence); }}
                    >
                      {pageOf(source)}
                    </button>
                  ))}
                </span>
              </p>
            );
          })}
        </div>
      )}

      {rules.length > 0 && (
        <section aria-label="Aturan di tiap buku" className="border-t border-[var(--edge)] pt-4">
          <p className="text-[15px] font-semibold text-slate-900">Kedua buku membahas ini</p>
          <p className="mt-1 text-sm text-slate-500">Kalau isinya berbeda, utamakan yang terbaru dan pastikan ke program studi.</p>
          <div className="mt-4 grid gap-x-8 gap-y-5 @min-[34rem]/thread:grid-cols-2">
            {rules.map((rule) => (
              <div key={rule.name}>
                <p className="text-[13px] font-semibold text-slate-900">{rule.name}</p>
                {rule.items.map(({ index, text, source }) => (
                  <button key={index} type="button" onClick={() => onShow(index, source, text)}
                    className="mt-1 flex min-h-11 w-full items-start text-left text-[15px] leading-relaxed text-slate-600 transition-colors duration-[var(--dur-quick)] hover:text-slate-900">
                    <span>{text} <span className="text-[13px] whitespace-nowrap text-slate-500 underline underline-offset-4">{pageOf(source)}</span></span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      {response?.mode === "evidence" && (
        <ul className="border-t border-[var(--edge)]">
          {sources.map((source, i) => (
            <li key={source.passage_idx} className="border-b border-[var(--edge)]">
              <button
                type="button"
                data-lit={active === i || undefined}
                onClick={() => onShow(i, source, "")}
                className="w-full py-4 text-left text-slate-500 transition-colors duration-[var(--dur-quick)] hover:text-slate-900 data-lit:text-slate-900"
              >
                <span className="font-editorial block text-[22px] leading-snug">{source.article}</span>
                <span className="mt-1 block text-[13px] tabular-nums">{source.chapter}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!streaming && response?.mode === "replay" && sources.length > 0 && (
        <SourceTrail sources={sources} answer={content} onOpenSource={onOpenSource} />
      )}
      {response?.mode === "replay" && (
        <TestVerdict question={response.question} model={response.model} precision={response.precision} />
      )}
      {response && response.mode !== "evidence" && <ResponseMeta res={response} />}
      {!streaming && content && response && sources.length > 0 && (
        <CopyButton text={withSources(response.question, content, sources)} />
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 2400);
  };
  return (
    <button type="button" onClick={() => void copy()}
      className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-xl px-2 text-[13px] font-medium text-slate-600 transition-colors duration-[var(--dur-quick)] hover:text-slate-900">
      {state === "done" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      <span aria-live="polite">{state === "done" ? "Tersalin" : state === "failed" ? "Browser menolak menyalin" : "Salin dengan sumber"}</span>
    </button>
  );
}

/** Wrong numbers are the costliest mistake, so they are compared with the cited pages. */
function NumberNote({ check }: { check: LiveAnswer["numbers"] }) {
  if (!check?.checked) return null;
  if (!check.unsupported.length) return <p>Angkanya sudah dicocokkan dengan bagian buku yang dikutip.</p>;
  return (
    <p className="flex items-start gap-1.5 font-medium text-amber-800">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
      <span>Angka {check.unsupported.join(", ")} tidak ada di bagian yang dikutip. Periksa dulu halamannya.</span>
    </p>
  );
}

function ResponseMeta({ res }: { res: LiveAnswer }) {
  if (res.mode === "evidence") {
    return (
      <div>
        <p className="text-[15px] font-semibold text-slate-900">Bagian buku panduan yang paling dekat</p>
        <p className="mt-1 text-sm text-slate-500">{res.error?.message}</p>
      </div>
    );
  }
  if (res.mode === "quote") {
    return (
      <div className="space-y-1.5 text-[13px] text-slate-500">
        <p>Contoh jawaban, dikutip kata demi kata dari buku panduan.</p>
        {res.error && <p className="font-medium text-amber-800">{res.error.message}</p>}
      </div>
    );
  }
  if (res.mode === "live") {
    return (
      <div className="space-y-1.5 text-[13px] text-slate-500">
        {!res.format_ok && (
          <p className="flex items-center gap-1.5 font-medium text-amber-800">
            <TriangleAlert className="size-3.5 shrink-0" /> Jawaban ini tidak menyebut pasal. Periksa dulu di buku panduan.
          </p>
        )}
        <NumberNote check={res.numbers} />
        <p>Dijawab dari buku panduan oleh {res.model.split("/").at(-1)} · {res.latency_s.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} detik</p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5 text-[14px] text-slate-500">
      {res.error ? (
        <p className="font-medium text-rose-700">{res.error.message} ({res.error.code})</p>
      ) : !res.format_ok && (
        <p className="font-medium text-amber-800">Jawaban ini tidak menyebut pasal. Periksa dulu di buku panduan.</p>
      )}
      <p title={`${res.precision}, ${res.tokens_in} token masuk, ${res.tokens_out} token keluar${res.peak_vram_mb == null ? "" : `, ${res.peak_vram_mb} MB memori`}`}>
        {res.mode === "replay" ? "Rekaman jawaban" : "Jawaban"} {res.model.split("/").at(-1)}, {res.latency_s.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} detik
      </p>
    </div>
  );
}
