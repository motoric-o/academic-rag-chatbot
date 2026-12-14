/**
 * SourcesPanel — regulation viewer with <mark> highlighting and
 * multi-granularity Paragraph (P#) + Sentence Index (S#) inspection.
 * Scrolls the highlighted passage into view once loaded.
 *
 * Owner: Member D (spec §12.2).
 */

import { useEffect, useRef, useState } from "react";
import { BookOpenText, X } from "lucide-react";
import {
  getRealHandbookSection,
  getSection,
  type HandbookSection,
} from "../../api";
import type { SectionDetailResponse } from "../../api/types";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";

interface SourcesPanelProps {
  sectionId: string;
  highlightText?: string;
  onClose: () => void;
}

type InspectorMode = "full" | "structured";

function renderHighlightedText(fullText: string, highlight?: string) {
  if (!highlight) return <p className="whitespace-pre-wrap">{fullText}</p>;

  const idx = fullText.toLowerCase().indexOf(highlight.toLowerCase());
  if (idx === -1) return <p className="whitespace-pre-wrap">{fullText}</p>;

  return (
    <p className="whitespace-pre-wrap">
      {fullText.slice(0, idx)}
      <mark className="rounded-md bg-amber-200/70 px-0.5 text-slate-900 shadow-[0_0_0_3px_rgb(253_230_138/0.45)]">
        {fullText.slice(idx, idx + highlight.length)}
      </mark>
      {fullText.slice(idx + highlight.length)}
    </p>
  );
}

export function SourcesPanel({ sectionId, highlightText, onClose }: SourcesPanelProps) {
  const [section, setSection] = useState<SectionDetailResponse | null>(null);
  const [structured, setStructured] = useState<HandbookSection | null>(null);
  const [viewMode, setViewMode] = useState<InspectorMode>("full");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setStructured(getRealHandbookSection(sectionId));

    getSection(sectionId)
      .then((data) => {
        if (!active) return;
        if (data) setSection(data);
        else setError(`Section "${sectionId}" not found.`);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load section");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sectionId]);

  useEffect(() => {
    if (loading) return;
    const mark = bodyRef.current?.querySelector("mark, [data-match='true']");
    mark?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [loading, viewMode]);

  return (
    <section aria-label="Source Document" className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-blue-600/10 text-blue-600">
            <BookOpenText className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900">Source Document</h3>
            <p className="font-mono text-[11px] text-slate-500">Section {sectionId}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors duration-300 hover:bg-surface/80 hover:text-slate-700"
          aria-label="Close sources panel"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* View mode: full text vs paragraph/sentence structure */}
      {structured && section && !loading && (
        <div className="px-4 pb-3">
          <Segmented
            stretch
            ariaLabel="Tampilan dokumen"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: "full", label: "Dokumen Utuh" },
              { value: "structured", label: `Paragraf & Kalimat (${structured.paragraphs.length}P)` },
            ]}
          />
        </div>
      )}

      {/* Content */}
      <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-4 pb-5">
        {loading && (
          <div className="space-y-3 pt-1" role="status" aria-label="Memuat dokumen">
            {["w-32", "w-full", "w-5/6", "w-4/6"].map((w, i) => (
              <div
                key={w}
                className={cn("h-3 rounded-full bg-slate-300/60", w)}
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        {section && !loading && (
          <div className=" space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-surface/70 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-900/5">
                {section.chapter}
              </span>
              <span className="rounded-md bg-blue-600/10 px-2 py-0.5 text-xs font-semibold text-blue-700">
                {section.article}
              </span>
            </div>

            {section.title && (
              <h4 className="text-[15px] leading-snug font-semibold text-slate-900">{section.title}</h4>
            )}

            <p className="text-[11px] text-slate-400">
              Section ID: <code className="font-mono text-slate-600">{section.section_id}</code>
            </p>

            {viewMode === "full" || !structured ? (
              <div className="frost rounded-2xl px-4 py-3.5 text-sm leading-relaxed text-slate-700">
                {renderHighlightedText(section.text, highlightText)}
              </div>
            ) : (
              <div className="space-y-3">
                {structured.paragraphs.map((par) => (
                  <div key={par.paragraph_id} className="frost rounded-2xl p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                        {par.paragraph_id}
                        {par.numbered_label && ` · Butir ${par.numbered_label}`}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{par.sentences.length} kalimat</span>
                    </div>
                    <div className="space-y-1.5">
                      {par.sentences.map((sent) => {
                        const isMatch =
                          Boolean(highlightText) &&
                          sent.text.toLowerCase().includes(highlightText!.slice(0, 24).toLowerCase());
                        return (
                          <div
                            key={sent.sentence_id}
                            data-match={isMatch}
                            className={cn(
                              "rounded-xl px-2.5 py-1.5 text-xs leading-relaxed",
                              isMatch
                                ? "bg-amber-100/80 text-slate-900 ring-1 ring-amber-300/80"
                                : "frost-inset text-slate-700",
                            )}
                          >
                            <span className="mr-1.5 inline-block rounded bg-surface/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                              {sent.sentence_id}
                            </span>
                            {renderHighlightedText(sent.text, highlightText)}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-slate-400 italic">
              Sumber diambil langsung dari Buku Panduan S1 Teknik Informatika v2024. Selalu verifikasi dengan
              dokumen resmi.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
