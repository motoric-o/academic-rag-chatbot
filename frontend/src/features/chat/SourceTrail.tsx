/**
 * SourceTrail — "Jejak Sumber": for every cited passage, the exact place to check
 * in the official Indonesian PDF: Bab › Pasal › Paragraf/Kalimat › Halaman › Baris,
 * with the original Indonesian line(s) and the English sentence the model read.
 *
 * Owner: Member D (Week 4).
 */

import { useEffect, useMemo, useState } from "react";
import type { SourceCitation } from "../../api/types";
import {
  CONFIDENCE_HINT,
  loadSourceLocator,
  traceSource,
  type SourceLocatorData,
  type TrailHit,
} from "@/lib/sourceTrail";

export function SourceTrail({
  sources,
  answer,
  onOpenSource,
}: {
  sources: SourceCitation[];
  answer: string;
  onOpenSource: (sectionId: string, text: string) => void;
}) {
  const [data, setData] = useState<SourceLocatorData | null>();
  const [lang, setLang] = useState<"id" | "en">("id");

  useEffect(() => {
    let alive = true;
    loadSourceLocator()
      .then((d) => alive && setData(d))
      .catch(() => alive && setData(null));
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(() => {
    return sources.map((src) => ({ src, hits: data ? traceSource(data, src.section_id, src.text, answer) : [] }));
  }, [data, sources, answer]);

  if (!sources.length) return null;

  return (
    <section aria-label="Jejak sumber" className="border-t border-[var(--edge)] pt-4 text-[15px]">
      <header className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 className="font-semibold text-slate-900">Tertulis di buku panduan</h3>
        <button
          type="button"
          onClick={() => setLang((l) => (l === "id" ? "en" : "id"))}
          disabled={!data}
          className="min-h-11 text-[14px] text-slate-500 underline decoration-[var(--edge-strong)] underline-offset-4 hover:text-slate-900"
        >
          {lang === "id" ? "Lihat versi Inggris" : "Lihat versi asli"}
        </button>
      </header>
      {data === undefined ? (
        <p className="text-slate-500" role="status">Mencari letaknya…</p>
      ) : (
        <ol>
          {rows.map(({ src, hits }) => (
            <li key={`${src.passage_idx}-${src.section_id}`} className="border-b border-[var(--edge)] pt-2 pb-1 last:border-0">
              {hits.length === 0
                ? <p className="text-slate-600">{src.article}, {src.chapter}</p>
                : hits.map((h, i) => <TrailRow key={i} hit={h} lang={lang} />)}
              <button
                type="button"
                onClick={() => onOpenSource(src.section_id, hits[0]?.sentence[lang] || src.text)}
                className="min-h-11 text-[14px] text-slate-500 underline decoration-[var(--edge-strong)] underline-offset-4 hover:text-slate-900"
              >
                Buka pasal lengkap
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function TrailRow({ hit, lang }: { hit: TrailHit; lang: "id" | "en" }) {
  const { section, sentence } = hit;
  return (
    <div className="mb-3 last-of-type:mb-0">
      <blockquote lang={lang} className="leading-relaxed text-slate-700">{lang === "id" ? sentence.id : sentence.en}</blockquote>
      <p className="mt-1 text-[14px] text-slate-500" title={CONFIDENCE_HINT[sentence.conf]}>
        Bab {section.chapter}, {section.titleId}, halaman {sentence.printed} (halaman {sentence.page} di PDF)
        {sentence.conf === "perkiraan" && " (perkiraan)"}
      </p>
    </div>
  );
}
