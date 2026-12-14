/**
 * ChatPage — Editorial Academic Q&A workspace.
 *
 * Layout: Asymmetric editorial masthead + hairline question index on empty
 * state; structured research-brief thread during Q&A; floating Liquid Glass
 * prompt dock with pointer-tracking specular sheen; floating glass right rail
 * for Sources & Evidence Search (shares the reading row on compact screens).
 *
 * Owner: Member D (spec §12.2).
 */

import { lazy, useState, useCallback, useRef, useEffect } from "react";
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpenText,
  FileSearch,
  LoaderCircle,
  RotateCcw,
  Search,
  TriangleAlert,
} from "lucide-react";
import type { AskResponse, ModelInfo } from "../../api/types";
import { askQuestion, getModels } from "../../api/client";
import { HandbookBoundary } from "@/components/ui/error-state";
import { MEMBER_D_SCENARIOS } from "../../data/memberDScenarios";
import { Segmented } from "@/components/ui/segmented";
import { ContextRing } from "@/components/ui/token-meter";
import { usePresence } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { AnswerCard } from "./AnswerCard";
import { ModelPicker } from "./ModelPicker";

const SourcesPanel = lazy(() => import("../sources/SourcesPanel").then((m) => ({ default: m.SourcesPanel })));
const HumanSearchInspector = lazy(() => import("./HumanSearchInspector").then((m) => ({ default: m.HumanSearchInspector })));

/* ------------------------------------------------------------------ */
/*  Types & constants                                                  */
/* ------------------------------------------------------------------ */

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  response?: AskResponse;
  loading?: boolean;
  error?: string;
}

/** A question pushed in from outside (command palette or ResultsPage). */
export interface ChatSeed {
  text: string;
  modelId?: string;
  precision?: string;
}

type RailTab = "sources" | "evidence";

const PRECISION_OPTIONS = ["4-bit", "8-bit", "fp16"] as const;

const MODE_HINT: Record<string, string> = {
  replay: "Chat memakai rekaman model jika tersedia. Jawaban dari buku panduan lokal diberi label tersendiri.",
  "live-hosted": "Jawaban dibuat langsung oleh model di server Groq.",
  "live-local": "Jawaban dibuat langsung oleh model di GPU lokal.",
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function ChatPage({ seed }: { seed?: ChatSeed }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState("qwen3-4b");
  const hasModel = models.some((model) => model.id === selectedModel);
  const [selectedPrecision, setSelectedPrecision] = useState<string>("4-bit");
  const [mode] = useState<"replay" | "live-hosted" | "live-local">("replay");
  const [submitting, setSubmitting] = useState(false);

  // Right rail (sources + evidence search share one floating glass sheet)
  const [railOpen, setRailOpen] = useState(false);
  const [railTab, setRailTab] = useState<RailTab>("evidence");
  const railMounted = usePresence(railOpen, 150);
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [highlightText, setHighlightText] = useState<string | undefined>();

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const composerRef = useRef<HTMLFormElement>(null);
  const railRef = useRef<HTMLElement>(null);

  useEffect(() => {
    getModels().then((list) => {
      setModels(list);
      setSelectedModel((id) => list.some((model) => model.id === id) ? id : list[0]?.id ?? "");
    });
  }, []);

  useEffect(() => {
    if (!seed) return;
    setRailOpen(false);
    setInput(seed.text);
    if (seed.modelId) setSelectedModel(seed.modelId);
    if (seed.precision && (PRECISION_OPTIONS as readonly string[]).includes(seed.precision)) {
      setSelectedPrecision(seed.precision);
    }
    inputRef.current?.focus();
  }, [seed]);

  useEffect(() => {
    if (messages.length > 0 && scrollRef.current && typeof scrollRef.current.scrollTo === "function") {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight });
    }
  }, [messages]);

  useEffect(() => {
    if (!railOpen) return;
    const trigger = document.activeElement;
    const panel = railRef.current;
    panel?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !panel?.closest("[inert]")) setRailOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (trigger instanceof HTMLElement && (panel?.contains(document.activeElement) || document.activeElement === document.body)) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [railOpen]);

  /* — submit — */
  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const q = input.trim();
      if (!q || !hasModel || submitting) return;

      const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: q };
      const assistantMsg: ChatMessage = { id: `a-${Date.now()}`, role: "assistant", content: "", loading: true };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setInput("");
      inputRef.current?.focus({ preventScroll: true });
      setSubmitting(true);
      if (scrollRef.current && getComputedStyle(scrollRef.current).visibility === "hidden") {
        setRailOpen(false);
      }

      try {
        const res = await askQuestion({
          question: q,
          model_id: selectedModel,
          precision: selectedPrecision,
          mode,
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id ? { ...m, content: res.answer_text, response: res, loading: false } : m,
          ),
        );
      } catch (err) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsg.id
              ? { ...m, loading: false, error: err instanceof Error ? err.message : "Something went wrong" }
              : m,
          ),
        );
      } finally {
        setSubmitting(false);
      }
    },
    [input, hasModel, selectedModel, selectedPrecision, mode, submitting],
  );

  /* — retry — */
  const handleRetry = useCallback(
    (msgId: string) => {
      const userMsg = messages.find((m, i) => m.role === "user" && messages[i + 1]?.id === msgId);
      if (userMsg) {
        setInput(userMsg.content);
        setMessages((prev) => prev.filter((m) => m.id !== msgId && m.id !== userMsg.id));
        inputRef.current?.focus();
      }
    },
    [messages],
  );

  /* — rail — */
  const openSource = useCallback((sectionId: string, text?: string) => {
    setOpenSectionId(sectionId);
    setHighlightText(text);
    setRailTab("sources");
    setRailOpen(true);
  }, []);

  const openEvidence = useCallback(() => {
    setRailTab("evidence");
    setRailOpen(true);
  }, []);

  const pickQuestion = useCallback((q: string) => {
    setInput(q);
    inputRef.current?.focus();
  }, []);

  function onComposerPointer(e: React.PointerEvent<HTMLFormElement>) {
    if (!composerRef.current) return;
    const rect = composerRef.current.getBoundingClientRect();
    composerRef.current.style.setProperty("--px", `${e.clientX - rect.left}px`);
    composerRef.current.style.setProperty("--py", `${e.clientY - rect.top}px`);
  }

  const lastResponse = [...messages].reverse().find((m) => m.response)?.response;
  const evidenceActive = railOpen && railTab === "evidence";

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="chat-stage" data-rail={railOpen ? "open" : "closed"}>
      {/* -- Scrollable reading column -- */}
      <div ref={scrollRef} className="chat-thread @container/thread overflow-y-auto [overflow-wrap:anywhere]">
        <div className={cn("mx-auto w-full px-4 pt-3 pb-6 @lg/thread:px-7 @lg/thread:pt-6", messages.length === 0 ? "max-w-4xl" : "max-w-3xl")}>
          {messages.length === 0 ? (
            <EmptyState onPick={pickQuestion} onBrowse={openEvidence} />
          ) : (
            <div className="space-y-8">
              {messages.map((msg) => (
                <MessageEntry key={msg.id} message={msg} onRetry={handleRetry} onOpenSource={openSource} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* -- Floating Liquid Glass Prompt Dock -- */}
      <div className="@container/dock relative z-30 col-start-1 row-start-2 px-3 pt-2 pb-4 @xl:px-6">
        <form
          ref={composerRef}
          onSubmit={handleSubmit}
          onPointerMove={onComposerPointer}
          className="glass group/dock relative mx-auto max-w-3xl overflow-visible rounded-[22px] transition-[border-color] duration-[var(--dur-quick)] ease-standard focus-within:border-[var(--edge-strong)]"
        >
          {/* Subtle Liquid Glass specular pointer glow */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-0 transition-opacity duration-[var(--dur-base)] ease-standard group-hover/dock:opacity-100"
            style={{
              background:
                "radial-gradient(240px circle at var(--px, 50%) var(--py, 0%), var(--hl), transparent 72%)",
            }}
          />

          <div className="px-4 pt-3 pb-1.5">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Type your question here…"
              aria-label="Pertanyaan"
              className="max-h-36 min-h-10 w-full resize-none bg-transparent text-[15px] leading-6 text-slate-900 [field-sizing:content] placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--edge)] px-2.5 py-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <span className="hidden pl-1.5 text-[11px] font-medium text-slate-400 @md/dock:inline">Model:</span>
              <ModelPicker models={models} value={selectedModel} onChange={setSelectedModel} />
              <span aria-hidden className="mx-1 hidden h-4 w-px bg-[var(--edge)] @md/dock:inline" />
              <span className="hidden pr-0.5 text-[11px] font-medium text-slate-400 @md/dock:inline">Precision:</span>
              <Segmented
                size="xs"
                ariaLabel="Precision"
                options={PRECISION_OPTIONS.map((p) => ({ value: p, label: p }))}
                value={selectedPrecision}
                onChange={setSelectedPrecision}
              />
              <ModeBadge mode={mode} />
            </div>

            <div className="ml-auto flex items-center gap-1.5">
              {lastResponse && lastResponse.mode !== "handbook" && <ContextRing input={lastResponse.tokens_in} output={lastResponse.tokens_out} />}
              <button
                type="button"
                onClick={() => (evidenceActive ? setRailOpen(false) : openEvidence())}
                aria-label="Cari Bukti Dokumen"
                aria-pressed={evidenceActive}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-[background-color,color,scale] duration-[var(--dur-quick)] ease-out active:scale-[0.97] active:duration-[var(--dur-micro)]",
                  evidenceActive
                    ? "bg-[var(--inset-bg)] font-semibold text-slate-900"
                    : "text-slate-600 hover:bg-[var(--inset-bg)] hover:text-slate-900",
                )}
              >
                <Search className="size-3.5" />
                <span>Cari Bukti<span className="@max-sm/dock:hidden"> Dokumen</span></span>
              </button>
              <button
                type="submit"
                disabled={(!input.trim() || !hasModel) && !submitting}
                aria-busy={submitting || undefined}
                aria-disabled={submitting || undefined}
                className="btn-primary h-8 shrink-0 rounded-xl px-3.5 text-xs"
              >
                Ask
                {submitting ? (
                  <LoaderCircle className="size-3.5 animate-spin [animation-duration:1.2s]" />
                ) : (
                  <ArrowUp className="size-3.5" />
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* -- Floating Liquid Glass Right Rail -- */}
      {railMounted && (
        <aside
          ref={railRef}
          tabIndex={-1}
          aria-label="Panel sumber dan bukti"
          data-state={railOpen ? "open" : "closed"}
          inert={!railOpen}
          className="glass chat-rail z-20 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl"
        >
          <div className="border-b border-[var(--edge)] p-2">
            <Segmented
              stretch
              ariaLabel="Isi panel"
              value={railTab}
              onChange={setRailTab}
              options={[
                { value: "sources", label: "Sumber dokumen", icon: <BookOpenText />, disabled: !openSectionId },
                { value: "evidence", label: "Cari bukti", icon: <Search /> },
              ]}
            />
          </div>
          <div className="min-h-0 flex-1">
            <HandbookBoundary>
              {railTab === "sources" && openSectionId ? (
                <SourcesPanel
                  key={`${openSectionId}|${highlightText ?? ""}`}
                  sectionId={openSectionId}
                  highlightText={highlightText}
                  onClose={() => setRailOpen(false)}
                />
              ) : (
                <HumanSearchInspector
                  isOpen
                  onClose={() => setRailOpen(false)}
                  onSelectQuestion={pickQuestion}
                  onOpenSection={openSource}
                />
              )}
            </HandbookBoundary>
          </div>
        </aside>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Sub-components                                                     */
/* ================================================================== */

function ModeBadge({ mode }: { mode: string }) {
  const tone =
    mode === "replay"
      ? "bg-amber-50 text-amber-800 border-amber-200/80 [--dot:var(--color-amber-500)]"
      : mode === "live-hosted"
        ? "bg-emerald-50 text-emerald-800 border-emerald-200/80 [--dot:var(--color-emerald-500)]"
        : "bg-slate-100 text-slate-700 border-[var(--edge)] [--dot:var(--color-blue-600)]";
  return (
    <span className="group ml-1 inline-flex @md/dock:relative">
      <span
        tabIndex={0}
        className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2 text-[11px] font-medium", tone)}
      >
        <span aria-hidden className="size-1.5 rounded-full bg-(--dot)" />
        <span>{mode}</span>
      </span>
      <span className="pop-hint bottom-full left-0 mb-2 w-52 @md/dock:right-0 @md/dock:left-auto">
        <span className="glass block rounded-xl p-2.5 text-[11px] leading-snug text-slate-600">{MODE_HINT[mode]}</span>
      </span>
    </span>
  );
}

function EmptyState({ onPick, onBrowse }: { onPick: (q: string) => void; onBrowse: () => void }) {
  return (
    <div className="space-y-8 pt-4">
      {/* Editorial Masthead */}
      <header className="animate-rise border-b border-[var(--edge)] pb-7">
        <p className="eyebrow">Buku Panduan S1 Teknik Informatika 2024 · Fixed RAG</p>
        <h2 className="font-editorial mt-2.5 max-w-2xl text-[clamp(1.875rem,5cqi,2.375rem)] leading-[1.08] font-normal text-slate-900">
          Ask a question about academic regulations
        </h2>
        <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-slate-500">
          Setiap jawaban terikat pada pasal resmi dengan nomor rujukan per kalimat, jejak Bab · Halaman · Baris, dan
          guardrail <code className="font-mono text-xs text-slate-700">NOT_FOUND</code> untuk pertanyaan di luar
          panduan.
        </p>

        {/* Quiet Inline Metric Strip */}
        <dl className="mt-6 grid grid-cols-2 gap-4 @lg/thread:grid-cols-4">
          {[
            { k: "Korpus", v: "50 Pasal" },
            { k: "Konfigurasi", v: "14 Model" },
            { k: "Test Split", v: "110 Soal" },
            { k: "Retrieval", v: "BM25 + bge-m3" },
          ].map((m) => (
            <div key={m.k} className="border-l border-[var(--edge)] pl-3">
              <dt className="text-[10.5px] font-medium tracking-wide text-slate-400 uppercase">{m.k}</dt>
              <dd className="mt-0.5 font-mono text-xs font-semibold text-slate-900 tabular-nums">{m.v}</dd>
            </div>
          ))}
        </dl>
      </header>

      {/* Asymmetric Split: Editorial Question Index (8 cols) + Evidence Workbench (4 cols) */}
      <div className="grid grid-cols-1 gap-8 @2xl/thread:grid-cols-12">
        <section className="@2xl/thread:col-span-8">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="eyebrow">Indeks pertanyaan cepat</h3>
            <span className="text-[11px] text-slate-400">Klik baris untuk memuat ke prompt</span>
          </div>

          <ul className="divide-y divide-[var(--edge)] border-y border-[var(--edge)]">
            {MEMBER_D_SCENARIOS.slice(0, 4).map((sc, i) => {
              const ev = sc.evidence[0];
              return (
                <li key={sc.id} className="animate-rise" style={{ animationDelay: `${35 + i * 35}ms` }}>
                  <button
                    type="button"
                    onClick={() => onPick(sc.questionId)}
                    title={sc.question}
                    className="group flex w-full items-start gap-4 py-3.5 text-left transition-colors duration-[var(--dur-quick)] hover:bg-[var(--inset-bg)]/70"
                  >
                    <span className="pt-0.5 pl-1 font-mono text-[11px] font-medium text-slate-400 tabular-nums">
                      0{i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{sc.title}</span>
                        {ev && (
                          <span className="rounded bg-[var(--inset-bg)] px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                            §{ev.sectionId}
                          </span>
                        )}
                        <span className="text-[10.5px] text-slate-400">{sc.type}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">{sc.questionId}</span>
                    </span>
                    <ArrowUpRight className="mt-1 mr-1 size-4 shrink-0 text-slate-300 transition-[translate,color] duration-[var(--dur-base)] ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-900" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="animate-rise @2xl/thread:col-span-4 [animation-delay:140ms]">
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--edge)] bg-[var(--inset-bg)] p-5">
            <div>
              <span className="grid size-9 place-items-center rounded-xl border border-[var(--edge)] bg-[var(--frost-bg)] text-slate-800">
                <FileSearch className="size-4" strokeWidth={1.75} />
              </span>
              <h3 className="mt-3.5 text-sm font-semibold text-slate-900">Telusuri bukti manual</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                Cari bukti per paragraf, kata kunci, atau nomor kalimat di
                Buku Panduan S1 TI.
              </p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {["Paragraf (P#)", "Kata Kunci", "Kalimat (S#)"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[var(--edge)] bg-[var(--frost-bg)] px-2 py-0.5 font-mono text-[10px] text-slate-600"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onBrowse}
              className="group mt-5 inline-flex items-center justify-between rounded-xl border border-[var(--edge)] bg-[var(--frost-bg)] px-3.5 py-2.5 text-xs font-semibold text-slate-900 transition-[border-color,scale] duration-[var(--dur-quick)] ease-out hover:border-[var(--edge-strong)] active:scale-[0.98]"
            >
              <span>Lihat semua {MEMBER_D_SCENARIOS.length} skenario</span>
              <ArrowRight className="size-3.5 text-slate-400 transition-[translate,color] duration-[var(--dur-base)] ease-out group-hover:translate-x-0.5 group-hover:text-slate-900" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function MessageEntry({
  message,
  onRetry,
  onOpenSource,
}: {
  message: ChatMessage;
  onRetry: (id: string) => void;
  onOpenSource: (sectionId: string, text: string) => void;
}) {
  if (message.role === "user") {
    return (
      <div className="animate-rise [animation-duration:320ms] border-l-2 border-[var(--cta-bg)] pl-4">
        <p className="eyebrow text-[10px]">Pertanyaan</p>
        <p className="mt-1 text-[17px] leading-snug font-semibold whitespace-pre-wrap text-slate-900">
          {message.content}
        </p>
      </div>
    );
  }

  return (
    <div className="animate-rise [animation-duration:320ms]">
      {message.loading ? (
        <div className="frost rounded-2xl px-5 py-4" role="status" aria-label="Sedang menyiapkan jawaban">
          <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <LoaderCircle className="size-3.5 animate-spin text-slate-500 [animation-duration:1.2s]" /> Membaca buku
            panduan…
          </p>
          <div className="mt-3 space-y-2">
            {["w-11/12", "w-4/5", "w-3/5"].map((w, idx) => (
              <div
                key={w}
                className={cn("calm-skeleton h-2.5 rounded-full", w)}
                style={{ "--shimmer-delay": `${idx * 140}ms` } as React.CSSProperties}
              />
            ))}
          </div>
        </div>
      ) : message.error ? (
        <div className="frost rounded-2xl border-rose-200/80 px-5 py-4">
          <p className="flex items-center gap-2 text-sm font-medium text-rose-700">
            <TriangleAlert className="size-4" /> {message.error}
          </p>
          <button type="button" onClick={() => onRetry(message.id)} className="btn-ghost mt-3">
            <RotateCcw className="size-3.5" /> Coba lagi
          </button>
        </div>
      ) : (
        <AnswerCard content={message.content} response={message.response} onOpenSource={onOpenSource} />
      )}
    </div>
  );
}
