/**
 * SourcesPanel — slide-in regulation viewer with <mark> highlighting and
 * multi-granularity Paragraph (P#) + Sentence Index (S#) inspection.
 *
 * Owner: Member D (spec §12.2).
 */

import { useEffect, useState } from "react";
import {
  getRealHandbookSection,
  getSection,
  type HandbookSection,
} from "../../api";
import type { SectionDetailResponse } from "../../api/types";

interface SourcesPanelProps {
  sectionId: string;
  highlightText?: string;
  onClose: () => void;
}

type InspectorMode = "full" | "structured";

export function SourcesPanel({
  sectionId,
  highlightText,
  onClose,
}: SourcesPanelProps) {
  const [section, setSection] = useState<SectionDetailResponse | null>(null);
  const [structured, setStructured] = useState<HandbookSection | null>(null);
  const [viewMode, setViewMode] = useState<InspectorMode>("full");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setStructured(getRealHandbookSection(sectionId));

    getSection(sectionId)
      .then((data) => {
        if (!active) return;
        if (data) {
          setSection(data);
        } else {
          setError(`Section "${sectionId}" not found.`);
        }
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

  function renderHighlightedText(fullText: string, highlight?: string) {
    if (!highlight) return <p className="whitespace-pre-wrap">{fullText}</p>;

    const idx = fullText.toLowerCase().indexOf(highlight.toLowerCase());
    if (idx === -1) return <p className="whitespace-pre-wrap">{fullText}</p>;

    const before = fullText.slice(0, idx);
    const match = fullText.slice(idx, idx + highlight.length);
    const after = fullText.slice(idx + highlight.length);

    return (
      <p className="whitespace-pre-wrap">
        {before}
        <mark className="rounded bg-amber-200/80 px-0.5 text-slate-900">
          {match}
        </mark>
        {after}
      </p>
    );
  }

  return (
    <aside className="flex w-96 flex-shrink-0 flex-col border-l border-slate-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-blue-600">
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.75}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
              />
            </svg>
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Source Document
            </h3>
            <p className="font-mono text-[11px] text-slate-500">
              Section {sectionId}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close sources panel"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>

      {/* View Mode Switcher (Full Text vs Paragraph/Sentence Structure) */}
      {structured && section && !loading && (
        <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("full")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                viewMode === "full"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Dokumen Utuh
            </button>
            <button
              type="button"
              onClick={() => setViewMode("structured")}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                viewMode === "structured"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Paragraf &amp; Kalimat ({structured.paragraphs.length}P)
            </button>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {loading && (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 w-32 rounded bg-slate-200" />
            <div className="h-3 w-full rounded bg-slate-200" />
            <div className="h-3 w-5/6 rounded bg-slate-200" />
            <div className="h-3 w-4/6 rounded bg-slate-200" />
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {section && !loading && (
          <div className="space-y-3.5">
            {/* Breadcrumb labels */}
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-600">
                {section.chapter}
              </span>
              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                {section.article}
              </span>
            </div>

            {/* Section title */}
            {section.title && (
              <h4 className="text-sm font-semibold leading-snug text-slate-900">
                {section.title}
              </h4>
            )}

            {/* Section ID */}
            <p className="text-[11px] text-slate-400">
              Section ID:{" "}
              <code className="font-mono text-slate-600">
                {section.section_id}
              </code>
            </p>

            {/* Body: Full vs Paragraph/Sentence Breakdown */}
            {viewMode === "full" || !structured ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-3 text-sm leading-relaxed text-slate-700">
                {renderHighlightedText(section.text, highlightText)}
              </div>
            ) : (
              <div className="space-y-3">
                {structured.paragraphs.map((par) => (
                  <div
                    key={par.paragraph_id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                        {par.paragraph_id}
                        {par.numbered_label && ` · Butir ${par.numbered_label}`}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {par.sentences.length} kalimat
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {par.sentences.map((sent) => {
                        const isMatch =
                          Boolean(highlightText) &&
                          sent.text
                            .toLowerCase()
                            .includes(
                              highlightText!.slice(0, 24).toLowerCase(),
                            );
                        return (
                          <div
                            key={sent.sentence_id}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs leading-relaxed ${
                              isMatch
                                ? "border-amber-300 bg-amber-50 text-slate-900"
                                : "border-slate-200/80 bg-white text-slate-700"
                            }`}
                          >
                            <span className="mr-1.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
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

            {/* Footer note */}
            <p className="text-[11px] italic text-slate-400">
              Sumber diambil langsung dari Buku Panduan S1 Teknik Informatika
              v2024. Selalu verifikasi dengan dokumen resmi.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
