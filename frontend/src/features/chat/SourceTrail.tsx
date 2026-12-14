/**
 * SourceTrail — "Jejak Sumber": for every cited passage, the exact place to check
 * in the official Indonesian PDF: Bab › Pasal › Paragraf/Kalimat › Halaman › Baris,
 * with the original Indonesian line(s) and the English sentence the model read.
 *
 * Owner: Member D (Week 4).
 */

import { useEffect, useMemo, useState } from "react";
import { FileSearch, Languages, MapPin } from "lucide-react";
import type { SourceCitation } from "../../api/types";
import {
  CONFIDENCE_HINT,
  lineLabel,
  loadSourceLocator,
  traceSource,
  type SourceLocatorData,
  type TrailHit,
} from "@/lib/sourceTrail";
import { cn } from "@/lib/utils";

const CONF_TONE = {
  tinggi: "bg-emerald-100 text-emerald-700 ring-emerald-300/60",
  sedang: "bg-sky-100 text-sky-700 ring-sky-300/60",
  perkiraan: "bg-amber-100 text-amber-800 ring-amber-300/60",
} as const;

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
    <section aria-label="Jejak sumber" className="frost rounded-2xl p-3.5">
      <header className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-700 uppercase">
          <MapPin className="size-3.5 text-blue-600" /> Jejak sumber di Buku Panduan
        </h3>
        <button
          type="button"
          onClick={() => setLang((l) => (l === "id" ? "en" : "id"))}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--edge)] bg-[var(--frost-bg)] px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors duration-[var(--dur-quick)] hover:border-[var(--edge-strong)] hover:text-slate-900"
          disabled={!data}
          aria-label="Ganti bahasa kutipan"
        >
          <Languages className="size-3" /> {lang === "id" ? "Asli (ID)" : "Dibaca model (EN)"}
        </button>
      </header>

      {data === undefined ? (
        <div className="space-y-2" aria-busy="true">
          <div className="h-3 w-2/3 rounded-full bg-[var(--inset-bg)]" />
          <div className="h-3 w-1/2 rounded-full bg-[var(--inset-bg)]" />
        </div>
      ) : (
        <ol className="space-y-2.5">
          {rows.map(({ src, hits }) => (
            <li key={`${src.passage_idx}-${src.section_id}`} className="rounded-xl bg-[var(--inset-bg)] p-2.5">
              {hits.length === 0 ? (
                <p className="text-xs text-slate-500">
                  [{src.passage_idx}] §{src.section_id} — lokasi baris tidak tersedia untuk pasal ini.
                </p>
              ) : (
                hits.map((h, i) => <TrailRow key={i} n={src.passage_idx} hit={h} lang={lang} first={i === 0} />)
              )}
              <button
                type="button"
                onClick={() => onOpenSource(src.section_id, hits[0]?.sentence[lang] || src.text)}
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
              >
                <FileSearch className="size-3" /> Buka pasal lengkap
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function TrailRow({ n, hit, lang, first }: { n: number; hit: TrailHit; lang: "id" | "en"; first: boolean }) {
  const { section, sentence } = hit;
  return (
    <div className={cn(!first && "mt-2 border-t border-[var(--edge)] pt-2")}>
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
        {first && (
          <span className="grid h-[18px] min-w-[18px] place-items-center rounded-md bg-slate-800 px-1 font-mono text-[10px] font-bold text-white">
            {n}
          </span>
        )}
        <Crumb strong>Bab {section.chapter}</Crumb>
        <Sep />
        <Crumb title={section.titleEn}>
          §{hit.sectionId} {section.titleId}
        </Crumb>
        <Sep />
        <Crumb>
          {sentence.p} · {sentence.s}
        </Crumb>
        <Sep />
        <Crumb strong>
          Hal. {sentence.page} <span className="font-normal text-slate-400">(cetak {sentence.printed})</span>
        </Crumb>
        <Sep />
        <Crumb strong>{lineLabel(sentence)}</Crumb>
        <span
          title={CONFIDENCE_HINT[sentence.conf]}
          className={cn("ml-auto rounded-md px-1.5 py-px text-[10px] font-semibold ring-1", CONF_TONE[sentence.conf])}
        >
          {sentence.conf}
        </span>
      </div>
      <blockquote className="mt-1.5 border-l-2 border-blue-300 pl-2.5 text-[12.5px] leading-relaxed text-slate-700">
        {lang === "id" ? sentence.id : sentence.en}
      </blockquote>
      {first && (
        <p className="mt-1 text-[10.5px] text-slate-400">Bab {section.chapter}: {section.chapterTitleId}</p>
      )}
    </div>
  );
}

function Crumb({ children, strong, title }: { children: React.ReactNode; strong?: boolean; title?: string }) {
  return (
    <span title={title} className={cn("max-w-[16rem] truncate", strong ? "font-semibold text-slate-800" : "text-slate-600")}>
      {children}
    </span>
  );
}

function Sep() {
  return <span className="text-slate-300">›</span>;
}
