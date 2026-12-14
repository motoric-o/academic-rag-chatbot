/**
 * ChatPage — primary Q&A interface.
 *
 * Layout: centered conversation column + floating frosted composer. Sources and
 * evidence search share ONE right rail (tabs) instead of two competing sidebars;
 * the column glides aside with a transform so nothing reflows per frame.
 *
 * Owner: Member D (spec §12.2).
 */

import { useState, useCallback, useRef, useEffect } from "react";
import { ArrowRight, ArrowUp, BookOpenText, LoaderCircle, RotateCcw, Search, Sparkles, TriangleAlert } from "lucide-react";
import type { AskResponse, ModelInfo } from "../../api/types";
import { askQuestion, getModels } from "../../api/client";
import { SourcesPanel } from "../sources/SourcesPanel";
import { HumanSearchInspector } from "./HumanSearchInspector";
import { MEMBER_D_SCENARIOS } from "../../data/memberDScenarios";
import { Segmented } from "@/components/ui/segmented";
import { ContextRing } from "@/components/ui/token-meter";
import { usePresence } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { AnswerCard } from "./AnswerCard";
import { ModelPicker } from "./ModelPicker";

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

/** A question pushed in from outside (command palette). */
export interface ChatSeed {
  text: string;
  nonce: number;
  /** Optional: pre-select the model (e.g. opened from "Hasil Uji › Per Soal"). */
  modelId?: string;
  precision?: string;
}

type RailTab = "sources" | "evidence";

const PRECISION_OPTIONS = ["4-bit", "8-bit", "fp16"] as const;

const MODE_HINT: Record<string, string> = {
  replay: "Jawaban diputar ulang dari hasil yang sudah tersimpan, jadi cepat dan konsisten.",
  "live-hosted": "Jawaban dibuat langsung oleh model di server Groq.",
  "live-local": "Jawaban dibuat langsung oleh model di GPU lokal.",
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function ChatPage({ seed, onSeedUsed }: { seed?: ChatSeed; onSeedUsed?: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState("qwen3-4b");
  const [selectedPrecision, setSelectedPrecision] = useState<string>("4-bit");
  const [mode] = useState<"replay" | "live-hosted" | "live-local">("replay");
  const [submitting, setSubmitting] = useState(false);

  // Right rail (sources + evidence search share one panel)
  const [railOpen, setRailOpen] = useState(false);
  const [railTab, setRailTab] = useState<RailTab>("evidence");
  const railMounted = usePresence(railOpen, 340);
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [highlightText, setHighlightText] = useState<string | undefined>();

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    getModels()
      .then(setModels)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!seed) return;
    setInput(seed.text);
    if (seed.modelId) setSelectedModel(seed.modelId);
    if (seed.precision && (PRECISION_OPTIONS as readonly string[]).includes(seed.precision)) {
      setSelectedPrecision(seed.precision);
    }
    inputRef.current?.focus();
    onSeedUsed?.();
  }, [seed, onSeedUsed]);

  useEffect(() => {
    if (messages.length > 0 && scrollRef.current && typeof scrollRef.current.scrollTo === "function") {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    if (!railOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setRailOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [railOpen]);

  /* — submit — */
  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const q = input.trim();
      if (!q || submitting) return;

      const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: q };
      const assistantMsg: ChatMessage = { id: `a-${Date.now()}`, role: "assistant", content: "", loading: true };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setInput("");
      setSubmitting(true);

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
    [input, selectedModel, selectedPrecision, mode, submitting],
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

  const lastResponse = [...messages].reverse().find((m) => m.response)?.response;
  const evidenceActive = railOpen && railTab === "evidence";

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="relative h-full overflow-hidden">
      <div className="chat-stage relative h-full" data-rail={railOpen ? "open" : "closed"}>
        {/* -- Messages -- */}
        <div ref={scrollRef} className="h-full overflow-y-auto">
          <div className="mx-auto w-full max-w-(--col-w) px-6 pt-8 pb-60">
            {messages.length === 0 ? (
              <EmptyState onPick={pickQuestion} onBrowse={openEvidence} />
            ) : (
              <div className="space-y-7">
                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} onRetry={handleRetry} onOpenSource={openSource} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* -- Floating composer -- */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-6 pb-4">
          <form
            onSubmit={handleSubmit}
            className="glass pointer-events-auto mx-auto max-w-(--col-w) rounded-[26px] p-2 transition-shadow duration-300 focus-within:shadow-[inset_0_1px_0_var(--hl),0_0_0_1px_rgb(59_130_246/0.3),0_24px_60px_-24px_rgb(30_64_120/0.45)]"
          >
            <div className="flex items-end gap-2 pl-3">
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
                disabled={submitting}
                aria-label="Pertanyaan"
                className="max-h-40 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[15px] leading-6 text-slate-900 [field-sizing:content] placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submitting || !input.trim()}
                className="btn-primary h-11 shrink-0 rounded-[18px] pr-3.5 pl-4"
              >
                Ask
                {submitting ? (
                  <LoaderCircle className="size-4 animate-spin [animation-duration:1.4s]" />
                ) : (
                  <ArrowUp className="size-4" />
                )}
              </button>
            </div>

            <div className="mt-1.5 flex items-center gap-1 border-t border-slate-900/5 px-1 pt-1.5">
              <span className="pl-1.5 text-[11px] font-semibold text-slate-400">Model:</span>
              <ModelPicker models={models} value={selectedModel} onChange={setSelectedModel} />
              <span aria-hidden className="mx-1.5 h-4 w-px bg-slate-900/10" />
              <span className="pr-1 text-[11px] font-semibold text-slate-400">Precision:</span>
              <Segmented
                size="xs"
                ariaLabel="Precision"
                options={PRECISION_OPTIONS.map((p) => ({ value: p, label: p }))}
                value={selectedPrecision}
                onChange={setSelectedPrecision}
              />
              <ModeBadge mode={mode} />

              <div className="ml-auto flex items-center gap-1">
                {lastResponse && <ContextRing input={lastResponse.tokens_in} output={lastResponse.tokens_out} />}
                <button
                  type="button"
                  onClick={() => (evidenceActive ? setRailOpen(false) : openEvidence())}
                  aria-pressed={evidenceActive}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors duration-300",
                    evidenceActive ? "bg-blue-600/10 text-blue-700" : "text-slate-600 hover:bg-surface/75 hover:text-slate-900",
                  )}
                >
                  <Search className="size-3.5" />
                  Cari Bukti Dokumen
                </button>
              </div>
            </div>
          </form>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            <kbd className="font-sans font-semibold">Enter</kbd> untuk kirim ·{" "}
            <kbd className="font-sans font-semibold">Shift + Enter</kbd> untuk baris baru
          </p>
        </div>
      </div>

      {/* -- Right rail: sources + evidence search -- */}
      {railMounted && (
        <aside
          aria-label="Panel sumber dan bukti"
          className={cn(
            "glass absolute top-3 right-3 bottom-3 z-20 flex w-(--rail-w) flex-col overflow-hidden rounded-3xl",
            railOpen ? "animate-slide-in" : "pointer-events-none animate-slide-out",
          )}
        >
          <div className="border-b border-slate-900/5 p-2">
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
      ? "bg-amber-100/80 text-amber-800 [--dot:var(--color-amber-500)]"
      : mode === "live-hosted"
        ? "bg-emerald-100/80 text-emerald-800 [--dot:var(--color-emerald-500)]"
        : "bg-violet-100/80 text-violet-800 [--dot:var(--color-violet-500)]";
  return (
    <span className="group relative ml-1.5 inline-flex">
      <span tabIndex={0} className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-[11px] font-semibold", tone)}>
        <span aria-hidden className="size-1.5 rounded-full bg-(--dot)" />
        <span>{mode}</span>
      </span>
      <span className="pop-hint bottom-full left-0 mb-2 w-56">
        <span className="glass block rounded-xl p-2.5 text-[11px] leading-snug text-slate-600">{MODE_HINT[mode]}</span>
      </span>
    </span>
  );
}

function EmptyState({ onPick, onBrowse }: { onPick: (q: string) => void; onBrowse: () => void }) {
  return (
    <div className="flex min-h-[calc(100vh-340px)] flex-col items-center justify-center text-center">
      <div className="relative mb-6 animate-rise">
        <div aria-hidden className="absolute inset-0 -z-10 scale-[1.8] rounded-full bg-gradient-to-br from-sky-300/45 via-blue-300/30 to-violet-300/45 blur-2xl" />
        <span className="frost grid size-16 place-items-center rounded-[22px] text-blue-600">
          <BookOpenText className="size-7" strokeWidth={1.75} />
        </span>
      </div>
      <h2 className="animate-rise text-[28px] font-semibold tracking-tight text-slate-900 [animation-delay:60ms]">
        Ask a question about academic regulations
      </h2>
      <p className="mt-2 max-w-lg animate-rise text-sm leading-relaxed text-slate-500 [animation-delay:120ms]">
        Setiap jawaban diberi nomor rujukan ke pasal di Buku Panduan S1 Teknik Informatika 2024. Arahkan kursor
        ke nomornya untuk melihat kutipan aslinya.
      </p>
      <p className="mt-1 animate-rise text-xs text-slate-400 [animation-delay:160ms]">
        e.g. "How long may academic leave last?"
      </p>

      <div className="mt-9 grid w-full grid-cols-2 gap-3">
        {MEMBER_D_SCENARIOS.slice(0, 4).map((sc, i) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => onPick(sc.questionId)}
            title={sc.question}
            className="frost lift group animate-rise rounded-2xl p-4 text-left"
            style={{ animationDelay: `${200 + i * 60}ms` }}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                {sc.scenarioCode}
              </span>
              <span className="text-[10px] font-medium text-slate-400">{sc.type}</span>
            </span>
            <span className="mt-2 block truncate text-sm font-semibold text-slate-800">{sc.title}</span>
            <span className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{sc.questionId}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={onBrowse}
        className="group mt-5 inline-flex animate-rise items-center gap-1.5 text-xs font-semibold text-blue-700 [animation-delay:460ms]"
      >
        Lihat semua {MEMBER_D_SCENARIOS.length} skenario & bukti dokumen
        <ArrowRight className="size-3.5 transition-transform duration-300 ease-glide group-hover:translate-x-0.5" />
      </button>
    </div>
  );
}

function MessageBubble({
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
      <div className="flex animate-rise justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-tr-md bg-gradient-to-b from-[#3d84f7] to-[#1f5fd8] px-4 py-2.5 text-[15px] leading-6 whitespace-pre-wrap text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_10px_24px_-12px_rgb(37_99_235/0.6)]">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex animate-rise gap-3">
      <span className="frost grid size-8 shrink-0 place-items-center rounded-xl text-blue-600">
        <Sparkles className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        {message.loading ? (
          <div className="frost rounded-2xl rounded-tl-md px-5 py-4" role="status" aria-label="Sedang menyiapkan jawaban">
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <LoaderCircle className="size-3.5 animate-spin text-blue-500 [animation-duration:1.6s]" /> Membaca buku panduan…
            </p>
            <div className="mt-3 space-y-2">
              {["w-11/12", "w-4/5", "w-3/5"].map((w, i) => (
                <div
                  key={w}
                  className={cn("h-2.5 rounded-full bg-slate-300/60", w)}
                  style={{ animationDelay: `${i * 180}ms` }}
                />
              ))}
            </div>
          </div>
        ) : message.error ? (
          <div className="frost rounded-2xl rounded-tl-md border-rose-200/80 px-5 py-4">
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
    </div>
  );
}
