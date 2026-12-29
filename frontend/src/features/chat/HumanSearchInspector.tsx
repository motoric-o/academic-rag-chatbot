/**
 * HumanSearchInspector — human evidence search & scenario inspector.
 *
 * 1. Scenario grid (SCN-D01 … SCN-D10) with persona, bilingual question and
 *    exact document citation targets.
 * 2. Gliding 3-mode granularity switch: Paragraph · Word index · Sentence index.
 * 3. Result cards with "open in document" and copy-quote actions.
 *
 * Owner: Member D.
 */

import { useState, useMemo, useEffect } from "react";
import { ArrowRight, Check, Copy, FileText, Languages, MessageSquareText, Search, TextQuote, WholeWord, X } from "lucide-react";
import { MEMBER_D_SCENARIOS } from "../../data/memberDScenarios";
import {
  searchHandbookEvidence,
  getWordFrequencySummary,
  type EvidenceSearchHit,
  type SearchGranularity,
} from "../../api/documentIndex";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";

interface HumanSearchInspectorProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectQuestion: (question: string) => void;
  onOpenSection?: (sectionId: string, highlightText?: string) => void;
}

const PLACEHOLDER: Record<SearchGranularity, string> = {
  paragraph: "Cari berdasarkan isi paragraf…",
  word: "Cari kata kunci, nomor SK, atau istilah…",
  sentence: "Cari berdasarkan indeks kalimat…",
};

export function HumanSearchInspector({
  isOpen,
  onClose,
  onSelectQuestion,
  onOpenSection,
}: HumanSearchInspectorProps) {
  const [activeTab, setActiveTab] = useState<SearchGranularity>("paragraph");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("dev_d_01");
  const [query, setQuery] = useState(
    () => MEMBER_D_SCENARIOS.find((s) => s.id === "dev_d_01")?.questionId ?? "",
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedScenario = useMemo(
    () => MEMBER_D_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? MEMBER_D_SCENARIOS[0],
    [selectedScenarioId],
  );

  useEffect(() => {
    if (!copiedKey) return;
    const t = window.setTimeout(() => setCopiedKey(null), 1800);
    return () => window.clearTimeout(t);
  }, [copiedKey]);

  const hits: EvidenceSearchHit[] = useMemo(() => {
    const q = query.trim();
    return q ? searchHandbookEvidence(q, activeTab, 6) : [];
  }, [query, activeTab]);

  const wordFreqs = useMemo(
    () => (activeTab === "word" && query.trim() ? getWordFrequencySummary(query) : []),
    [query, activeTab],
  );

  function pickScenario(id: string) {
    setSelectedScenarioId(id);
    const found = MEMBER_D_SCENARIOS.find((s) => s.id === id);
    if (found) setQuery(found.questionId);
  }

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
    } catch {
      setCopiedKey("failed-" + key);
    }
  }

  if (!isOpen) return null;

  return (
    <section className="flex h-full flex-col" aria-label="Human Evidence Search Inspector">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl border border-[var(--edge)] bg-[var(--frost-bg)] text-slate-700">
            <Search className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">Human Evidence Search</h2>
            <p className="text-[11px] text-slate-500">Telusuri bukti per paragraf, kata, atau kalimat</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel"
          className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors duration-[var(--dur-quick)] hover:bg-[var(--inset-bg)] hover:text-slate-800"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-5">
        {/* Scenario grid */}
        <div className="space-y-2">
          <p className="eyebrow">Skenario soal ({MEMBER_D_SCENARIOS.length} soal real)</p>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Pilih skenario">
            {MEMBER_D_SCENARIOS.map((s) => {
              const active = s.id === selectedScenarioId;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  title={`${s.title} (${s.type})`}
                  onClick={() => pickScenario(s.id)}
                  className={cn(
                    "relative h-9 rounded-xl font-mono text-[11px] font-bold transition-[background-color,color,border-color,scale] duration-[var(--dur-quick)] ease-out active:scale-[0.97] active:duration-[var(--dur-micro)]",
                    active
                      ? "bg-[var(--cta-bg)] text-[var(--cta-fg)]"
                      : "border border-[var(--edge)] bg-[var(--frost-bg)] text-slate-600 hover:border-[var(--edge-strong)] hover:text-slate-900",
                  )}
                >
                  {s.scenarioCode.replace("SCN-", "")}
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1 right-1 size-1.5 rounded-full",
                      s.answerable ? "bg-emerald-400" : "bg-amber-400",
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected scenario */}
        <div className="frost space-y-3 rounded-2xl p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="font-mono text-[11px] font-bold text-blue-700">
                {selectedScenario.scenarioCode} · {selectedScenario.type}
              </span>
              <p className="mt-0.5 text-sm leading-snug font-semibold text-slate-900">{selectedScenario.title}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                selectedScenario.answerable ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800",
              )}
            >
              {selectedScenario.answerable ? "Ada di panduan" : "Tidak ada di panduan"}
            </span>
          </div>

          <p className="text-xs leading-snug text-slate-600">
            <span className="font-semibold text-slate-500">Persona: </span>
            {selectedScenario.userPersona}
          </p>

          <div className="frost-inset rounded-xl p-2.5">
            <p className="text-xs leading-snug font-semibold text-slate-800">{selectedScenario.questionId}</p>
            <p className="mt-1 text-[11px] text-slate-500 italic">EN: {selectedScenario.question}</p>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onSelectQuestion(selectedScenario.questionId)}
              className="btn-primary h-8 flex-1 rounded-lg px-3 text-xs"
            >
              <MessageSquareText className="size-3.5" />
              Tanyakan ke Chat
            </button>
            <button
              type="button"
              onClick={() => onSelectQuestion(selectedScenario.question)}
              className="btn-ghost h-8 rounded-lg"
              title="Tanyakan dalam Bahasa Inggris"
            >
              <Languages className="size-3.5" /> EN
            </button>
          </div>

          {selectedScenario.evidence.length > 0 && (
            <div className="border-t border-slate-900/5 pt-2.5">
              <span className="text-[11px] font-medium text-slate-500">Target bukti dokumen</span>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {selectedScenario.evidence.map((ev, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onOpenSection?.(ev.sectionId, ev.excerptId.slice(0, 40))}
                    className="inline-flex items-center gap-1 rounded-md bg-surface/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 ring-1 ring-slate-900/5 transition-colors duration-300 hover:bg-blue-600/10 hover:text-blue-700"
                  >
                    §{ev.sectionId} · {ev.paragraphId}
                    {ev.sentenceIds.length > 0 && ` · ${ev.sentenceIds.join(",")}`}
                    <span className="text-slate-400">({ev.page})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Granularity + search */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Granularitas pencarian</span>
            <span className="font-mono text-[10px] text-slate-400">{hits.length} hasil</span>
          </div>
          <Segmented
            stretch
            ariaLabel="Granularitas pencarian"
            value={activeTab}
            onChange={setActiveTab}
            options={[
              { value: "paragraph", label: "Paragraf", icon: <FileText /> },
              { value: "word", label: "Kata Kunci", icon: <WholeWord /> },
              { value: "sentence", label: "Kalimat", icon: <TextQuote /> },
            ]}
          />
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={PLACEHOLDER[activeTab]}
              aria-label="Kata pencarian bukti"
              className="field py-2 pr-8 pl-8 text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-900/5 hover:text-slate-700"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        </div>

        {wordFreqs.length > 0 && (
          <div className=" space-y-1.5">
            <span className="eyebrow">Frekuensi kata terindeks</span>
            <div className="flex flex-wrap gap-1">
              {wordFreqs.map((wf) => (
                <button
                  key={wf.word}
                  type="button"
                  onClick={() => setQuery(wf.word)}
                  className="inline-flex items-center gap-1 rounded-lg bg-surface/70 py-0.5 pr-0.5 pl-2 text-[11px] text-slate-700 ring-1 ring-slate-900/5 transition-colors duration-300 hover:bg-blue-600/10 hover:text-blue-700"
                >
                  <span className="font-medium">{wf.word}</span>
                  <span className="rounded-md bg-slate-900/5 px-1 font-mono text-[10px] text-slate-500">
                    {wf.total_occurrences}x
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Results */}
        <div className="space-y-2">
          {hits.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300/80 p-5 text-center text-xs text-slate-400">
              {query.trim()
                ? "Tidak ada bukti yang cocok dengan pencarian."
                : "Ketik kata kunci atau pilih skenario untuk mencari bukti dokumen."}
            </div>
          ) : (
            hits.map((hit, idx) => {
              const itemKey = `${hit.section_id}-${hit.paragraph_id}-${hit.sentence_id ?? idx}`;
              return (
                <article
                  key={itemKey}
                  className="frost lift space-y-2 rounded-2xl p-3"
                  style={{ animationDelay: `${Math.min(idx, 5) * 35}ms` }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="font-semibold text-blue-700">§{hit.section_id}</span>
                      <span className="truncate text-slate-600" title={hit.section_title}>
                        {hit.section_title}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">Hal. {hit.page_start}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 text-[10px]">
                    <span className="rounded-md bg-slate-900/5 px-1.5 py-0.5 font-mono text-slate-700">
                      {hit.paragraph_id}
                    </span>
                    {hit.sentence_id && (
                      <span className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 font-mono text-indigo-700">
                        {hit.sentence_id}
                      </span>
                    )}
                    {hit.matched_terms.length > 0 && (
                      <span className="text-emerald-600">cocok: {hit.matched_terms.slice(0, 3).join(", ")}</span>
                    )}
                    <span className="ml-auto font-mono text-slate-400">skor {hit.score}</span>
                  </div>

                  <p className="line-clamp-4 text-xs leading-relaxed text-slate-700">{hit.text}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/5 pt-2 text-[11px]">
                    {onOpenSection && (
                      <button
                        type="button"
                        onClick={() => onOpenSection(hit.section_id, hit.text.slice(0, 40))}
                        className="group inline-flex items-center gap-1 font-semibold text-blue-700"
                      >
                        Buka di panel dokumen
                        <ArrowRight className="size-3 transition-transform duration-[var(--dur-base)] ease-out group-hover:translate-x-0.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy(hit.text, itemKey)}
                      className="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-500 transition-colors duration-300 hover:bg-slate-900/5 hover:text-slate-800"
                    >
                      {copiedKey === itemKey ? (
                        <>
                          <Check className="size-3 text-emerald-600" /> Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" /> {copiedKey === "failed-" + itemKey ? "Gagal menyalin" : "Salin kutipan"}
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
