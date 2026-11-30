/**
 * HumanSearchInspector — 21st.dev inspired human evidence search & scenario inspector.
 *
 * Provides:
 * 1. 3-mode live granular search:
 *    - Paragraph level (§section · P#)
 *    - Word / token inverted index (exact matches & frequencies)
 *    - Sentence index (§section · P# · S#)
 * 2. Scenario selector (SCN-D01 to SCN-D10) with persona, expected gold answer,
 *    and exact document citation targets.
 * 3. Quick-ask and copy quote actions.
 *
 * Owner: Member D.
 */

import { useState, useMemo, useEffect } from "react";
import {
  MEMBER_D_SCENARIOS,
} from "../../data/memberDScenarios";
import {
  searchHandbookEvidence,
  getWordFrequencySummary,
  type EvidenceSearchHit,
  type SearchGranularity,
} from "../../api/documentIndex";

interface HumanSearchInspectorProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectQuestion: (question: string) => void;
  onOpenSection?: (sectionId: string, highlightText?: string) => void;
}

export function HumanSearchInspector({
  isOpen,
  onClose,
  onSelectQuestion,
  onOpenSection,
}: HumanSearchInspectorProps) {
  const [activeTab, setActiveTab] = useState<SearchGranularity>("paragraph");
  const [query, setQuery] = useState("");
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("dev_d_01");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedScenario = useMemo(
    () => MEMBER_D_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? MEMBER_D_SCENARIOS[0],
    [selectedScenarioId],
  );

  // Auto-fill query when a scenario is picked if query is empty or matched previous scenario
  useEffect(() => {
    if (selectedScenario) {
      if (!query || MEMBER_D_SCENARIOS.some((s) => s.question === query || s.questionId === query)) {
        setQuery(selectedScenario.questionId);
      }
    }
  }, [selectedScenario]);

  // Execute multi-granularity search
  const hits: EvidenceSearchHit[] = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return searchHandbookEvidence(q, activeTab, 6);
  }, [query, activeTab]);

  // Word frequency chips when in word mode
  const wordFreqs = useMemo(() => {
    if (activeTab !== "word" || !query.trim()) return [];
    return getWordFrequencySummary(query);
  }, [query, activeTab]);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  if (!isOpen) return null;

  return (
    <aside
      className="flex w-96 flex-col border-l border-slate-200 bg-white/95 backdrop-blur-md shadow-xl transition-all duration-200 z-20"
      aria-label="Human Evidence Search Inspector"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 bg-gradient-to-r from-slate-50 to-white">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-600 text-[11px] font-bold text-white shadow-xs">
            21st
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              Human Evidence Search
              <span className="rounded-full bg-blue-100 px-1.5 py-0.2 text-[10px] font-semibold text-blue-700">
                Member D
              </span>
            </h2>
            <p className="text-[11px] text-slate-500">Pencarian bukti multi-granularity & skenario</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          title="Tutup Panel (ESC)"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* Scenario Selector Dropdown / Pills */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pilih Skenario Soal (10 Soal Real)
          </label>
          <select
            value={selectedScenarioId}
            onChange={(e) => {
              setSelectedScenarioId(e.target.value);
              const found = MEMBER_D_SCENARIOS.find((s) => s.id === e.target.value);
              if (found) {
                setQuery(found.questionId);
              }
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {MEMBER_D_SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>
                [{s.scenarioCode}] {s.title} ({s.type})
              </option>
            ))}
          </select>
        </div>

        {/* Selected Scenario Card (21st.dev card style) */}
        {selectedScenario && (
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 shadow-xs space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 border border-blue-200/50">
                {selectedScenario.scenarioCode} · {selectedScenario.type}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  selectedScenario.answerable
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                    : "bg-amber-50 text-amber-700 border border-amber-200/60"
                }`}
              >
                {selectedScenario.answerable ? "✓ Ada di Panduan" : "⚠ Unanswerable (NOT_FOUND)"}
              </span>
            </div>

            <div>
              <p className="text-[11px] font-medium text-slate-400 uppercase">Persona</p>
              <p className="text-xs text-slate-700 leading-snug">{selectedScenario.userPersona}</p>
            </div>

            <div className="rounded-lg bg-white p-2.5 border border-slate-200/80">
              <p className="text-[11px] font-semibold text-slate-800 leading-snug">
                {selectedScenario.questionId}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 italic">
                EN: {selectedScenario.question}
              </p>
            </div>

            {/* Quick Actions for Scenario */}
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectQuestion(selectedScenario.questionId)}
                className="flex-1 rounded-md bg-blue-600 px-2.5 py-1 text-center text-xs font-medium text-white hover:bg-blue-700 shadow-xs transition-colors"
              >
                💬 Tanyakan ke Chat
              </button>
              <button
                type="button"
                onClick={() => onSelectQuestion(selectedScenario.question)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                title="Tanyakan dalam Bahasa Inggris"
              >
                🇬🇧 EN
              </button>
            </div>

            {/* Target Citations */}
            {selectedScenario.evidence.length > 0 && (
              <div className="border-t border-slate-200/70 pt-2">
                <span className="text-[11px] font-medium text-slate-500">Target Bukti Dokumen:</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {selectedScenario.evidence.map((ev, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-mono text-slate-700"
                    >
                      §{ev.sectionId} · {ev.paragraphId}
                      {ev.sentenceIds.length > 0 && ` · ${ev.sentenceIds.join(",")}`}
                      <span className="text-slate-400">({ev.page})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3-Mode Granularity Tabs (21st.dev Segmented Controller) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Granularitas Pencarian
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              {hits.length} hasil
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-center text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab("paragraph")}
              className={`rounded-md py-1 transition-all ${
                activeTab === "paragraph"
                  ? "bg-white text-blue-700 font-semibold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              📄 Paragraf
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("word")}
              className={`rounded-md py-1 transition-all ${
                activeTab === "word"
                  ? "bg-white text-blue-700 font-semibold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🔍 Kata Kunci
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("sentence")}
              className={`rounded-md py-1 transition-all ${
                activeTab === "sentence"
                  ? "bg-white text-blue-700 font-semibold shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🔤 Kalimat
            </button>
          </div>
        </div>

        {/* Search Input Box */}
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Cari berdasarkan ${
              activeTab === "paragraph"
                ? "isi paragraf..."
                : activeTab === "word"
                  ? "kata kunci / nomor SK / istilah..."
                  : "indeks kalimat..."
            }`}
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-7 text-xs placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <svg
            className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          )}
        </div>

        {/* Word frequency tags when in word mode */}
        {activeTab === "word" && wordFreqs.length > 0 && (
          <div className="space-y-1">
            <span className="text-[10px] font-medium text-slate-400 uppercase">
              Frekuensi Kata Terindeks
            </span>
            <div className="flex flex-wrap gap-1">
              {wordFreqs.map((wf) => (
                <button
                  key={wf.word}
                  type="button"
                  onClick={() => setQuery(wf.word)}
                  className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                >
                  <span className="font-medium">{wf.word}</span>
                  <span className="rounded bg-slate-200 px-1 text-[9px] text-slate-600">
                    {wf.total_occurrences}x
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search Results List */}
        <div className="space-y-2">
          {hits.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
              {query.trim()
                ? "Tidak ada bukti yang cocok dengan pencarian."
                : "Ketik kata kunci atau pilih skenario untuk mencari bukti dokumen."}
            </div>
          ) : (
            hits.map((hit, idx) => {
              const itemKey = `${hit.section_id}-${hit.paragraph_id}-${hit.sentence_id ?? idx}`;
              return (
                <div
                  key={itemKey}
                  className="group rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs hover:border-blue-300 hover:shadow-xs transition-all space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-blue-700">
                        §{hit.section_id}
                      </span>
                      <span className="text-slate-600 truncate max-w-[170px]" title={hit.section_title}>
                        {hit.section_title}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">
                      Hal. {hit.page_start}
                    </span>
                  </div>

                  {/* Structural Chips */}
                  <div className="flex flex-wrap items-center gap-1 text-[10px]">
                    <span className="rounded bg-slate-100 px-1.5 py-0.2 font-mono text-slate-700">
                      {hit.paragraph_id}
                    </span>
                    {hit.sentence_id && (
                      <span className="rounded bg-indigo-50 px-1.5 py-0.2 font-mono text-indigo-700">
                        {hit.sentence_id}
                      </span>
                    )}
                    {hit.matched_terms.length > 0 && (
                      <span className="text-[10px] text-emerald-600">
                        match: {hit.matched_terms.slice(0, 3).join(", ")}
                      </span>
                    )}
                    <span className="ml-auto text-[10px] font-medium text-slate-400">
                      score: {hit.score}
                    </span>
                  </div>

                  {/* Snippet text */}
                  <p className="text-xs text-slate-700 leading-relaxed line-clamp-3 group-hover:line-clamp-none transition-all">
                    {hit.text}
                  </p>

                  {/* Hit Footer Actions */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                    {onOpenSection && (
                      <button
                        type="button"
                        onClick={() => onOpenSection(hit.section_id, hit.text.slice(0, 40))}
                        className="text-blue-600 hover:underline font-medium"
                      >
                        Buka di Panel Dokumen →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy(hit.text, itemKey)}
                      className="rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors ml-auto"
                    >
                      {copiedKey === itemKey ? "✓ Tersalin" : "Salin Kutipan"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
