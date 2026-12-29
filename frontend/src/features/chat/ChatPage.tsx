/**
 * ChatPage — Editorial Academic Q&A workspace.
 *
 * Question and answer on one side, the real handbook pages on the other. Every cited sentence
 * moves the desk to its page and marks the matching line.
 *
 * Owner: Member D (spec §12.2).
 */

import { lazy, useState, useCallback, useRef, useEffect } from "react";
import {
  ArrowUp,
  BookOpenText,
  RotateCcw,
  Search,
  Square,
  SquarePen,
  TriangleAlert,
} from "lucide-react";
import type { ModelInfo, SourceCitation } from "../../api/types";
import { askLive, type ChatTurn, type LiveAnswer } from "../../api/chatStream";
import { askQuestion, getModels } from "../../api/client";
import { HandbookBoundary } from "@/components/ui/error-state";
import { Segmented } from "@/components/ui/segmented";
import { usePresence } from "@/lib/motion";
import { loadPages, type PagesInfo } from "./deskEngine";
import { EXAMPLE_QUESTIONS, followUps, quoteExample, sectionOf } from "@/data/examples";
import { VERSION_LABEL } from "@/data/week4";
import { cn } from "@/lib/utils";
import { AnswerCard } from "./AnswerCard";
import { firstCited } from "./citations";
import { ModelPicker } from "./ModelPicker";
import { PageDesk, type Evidence } from "./PageDesk";

const SourcesPanel = lazy(() => import("../sources/SourcesPanel").then((m) => ({ default: m.SourcesPanel })));
const HumanSearchInspector = lazy(() => import("./HumanSearchInspector").then((m) => ({ default: m.HumanSearchInspector })));

/* ------------------------------------------------------------------ */
/*  Types & constants                                                  */
/* ------------------------------------------------------------------ */

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  response?: LiveAnswer;
  loading?: boolean;
  streaming?: boolean;
  sources?: SourceCitation[];
  status?: string;
  error?: string;
  /** The reader pressed stop. What had arrived is kept. */
  stopped?: boolean;
}

/** A question pushed in from outside (command palette or ResultsPage). */
export interface ChatSeed {
  text: string;
  modelId?: string;
  precision?: string;
}

type RailTab = "sources" | "evidence";
type AnswerSource = "live" | "recorded";

/** Finished questions to the handbook, oldest first. Greetings, failed and recorded turns are left out. */
function liveHistory(messages: ChatMessage[]): ChatTurn[] {
  return messages.flatMap((m, i) => {
    const res = m.response;
    if (!res || !["live", "quote", "evidence"].includes(res.mode)) return [];
    const answer = res.abstained ? "Tidak ada di buku panduan."
      : m.content || `Bagian yang ditampilkan: ${res.cited_sources.map((s) => s.article).join("; ")}.`;
    return [{ role: "user" as const, content: messages[i - 1].content }, { role: "assistant" as const, content: answer }];
  });
}

/** The conversation survives a reload, but not the closed tab: campus computers are shared. */
const STORE = "chat";
const STORED_MESSAGES = 40;

function storedMessages(): ChatMessage[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORE) ?? "[]");
    return Array.isArray(saved) ? saved.filter((m) => typeof m?.id === "string" && typeof m.content === "string") : [];
  } catch {
    return [];
  }
}

/** The same questions in a new order, so every visit offers different ones. */
const shuffled = (questions: string[]) =>
  questions.map((q) => [Math.random(), q] as const).sort((a, b) => a[0] - b[0]).map(([, q]) => q);

/** The experiment was run in English, so only English test questions have a recording. */
const RECORDED_QUESTIONS = [
  "How many supervision sessions are required?",
  "How many credit units are scheduled for semester 1?",
  "How long is a proposal or project portfolio valid?",
  "Can I ask the coordinator about a bug during KP class?",
];

const MODE_HINT: Record<string, string> = {
  replay: "Jawaban asli model dari pengujian. Hanya untuk 150 soal uji.",
  "live-hosted": "Jawaban dibuat langsung oleh model di server Groq.",
  "live-local": "Jawaban dibuat langsung oleh model di GPU lokal.",
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function ChatPage({ seed }: { seed?: ChatSeed }) {
  const [examples] = useState(() => ({ live: shuffled(EXAMPLE_QUESTIONS), recorded: shuffled(RECORDED_QUESTIONS) }));
  const [messages, setMessages] = useState(storedMessages);
  const [answerSource, setAnswerSource] = useState<AnswerSource>("live");
  const recorded = answerSource === "recorded";
  const [input, setInput] = useState("");
  const [models, setModels] = useState<ModelInfo[]>();
  const [reload, setReload] = useState(0);
  const [selectedModel, setSelectedModel] = useState("qwen3-4b");
  const model = models?.find((m) => m.id === selectedModel);
  const [requestedPrecision, setSelectedPrecision] = useState("4-bit");
  const [live, setLive] = useState(false);
  const canLive = model?.available_modes.includes("live-hosted") && model.provider === "groq";
  const mode = canLive && live ? "live-hosted" : "replay";
  const precisions = model?.replay_precisions ?? [];
  const selectedPrecision = precisions.includes(requestedPrecision) ? requestedPrecision : precisions[0] ?? model?.precision;
  const canSubmit = !recorded || !!model?.available_modes.includes(mode);
  const [submitting, setSubmitting] = useState(false);
  const request = useRef<AbortController | null>(null);
  const [round, setRound] = useState(0);

  // Right rail (sources + evidence search share one floating glass sheet)
  const [railOpen, setRailOpen] = useState(false);
  const [railTab, setRailTab] = useState<RailTab>("evidence");
  const railMounted = usePresence(railOpen, 150);
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [highlightText, setHighlightText] = useState<string | undefined>();

  /** The books stay closed until a question or a page label needs them. */
  const [deskOpen, setDeskOpen] = useState(false);
  const [ghostHidden, setGhostHidden] = useState(false);
  // The first three are listed on the empty page, so the suggestion starts after them.
  const asked = messages.filter((m) => m.role === "user").map((m) => m.content);
  const pool = examples[answerSource];
  const suggestion = [...pool.slice(3), ...pool.slice(0, 3)].find((q) => !asked.includes(q));
  const ghost = input || ghostHidden || submitting ? undefined : suggestion;

  // What the desk shows. `active` is the lit sentence, as "message/sentence".
  const [found, setFound] = useState<SourceCitation[]>();
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  /** Off as soon as the reader scrolls by hand. */
  const follow = useRef(true);
  const anchor = useRef<{ x: number; y: number } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const railRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    getModels().then((list) => {
      if (!active) return;
      setModels(list);
      setSelectedModel((id) => list.some((model) => model.id === id) ? id : list[0]?.id ?? "");
    });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    if (submitting) return;
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-STORED_MESSAGES)));
    } catch { /* storage is full or blocked: the chat works without it */ }
  }, [messages, submitting]);

  useEffect(() => {
    if (!seed) return;
    setRailOpen(false);
    setInput(seed.text);
    setAnswerSource(seed.modelId ? "recorded" : "live");
    if (seed.modelId) setSelectedModel(seed.modelId);
    setLive(false);
    if (seed.precision) setSelectedPrecision(seed.precision);
    inputRef.current?.focus();
  }, [seed]);

  useEffect(() => {
    const thread = scrollRef.current;
    if (!messages.length || !thread || typeof thread.scrollTo !== "function") return;
    // Keep the newest question at the top, so its answer is read from the start.
    const question = [...thread.querySelectorAll<HTMLElement>("[data-question]")].at(-1);
    if (!follow.current || !question) return;
    const top = question.getBoundingClientRect().top - thread.getBoundingClientRect().top + thread.scrollTop;
    thread.scrollTo({ top: top - 20 });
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

  const showEvidence = useCallback((key: string, source: SourceCitation, query: string) => {
    setActive(key);
    setEvidence({ source, query });
    setDeskOpen(true);
  }, []);

  /** A thin line from the lit sentence to the marked line on the page. */
  const drawLine = useCallback(() => {
    const stage = stageRef.current;
    const thread = scrollRef.current;
    const refs = thread?.querySelectorAll("[data-lit] .page-ref");
    // After the last label, so the line never runs through a neighbouring one.
    const sentence = (refs?.[refs.length - 1] ?? thread?.querySelector("[data-lit]"))?.getBoundingClientRect();
    const desk = stage?.querySelector(".page-desk")?.getBoundingClientRect();
    const end = anchor.current;
    let d = "";
    if (stage?.dataset.desk === "open" && thread && sentence && desk && end) {
      const base = stage.getBoundingClientRect();
      const view = thread.getBoundingClientRect();
      const y = sentence.top + sentence.height / 2;
      const target = desk.top + end.y;
      const beside = desk.left >= view.right - 2;
      if (beside && y > view.top + 8 && y < view.bottom - 8 && target > desk.top + 8 && target < desk.bottom - 8) {
        // Level through the blank rest of the text line, then a curve over the desk only.
        const from = y - base.top;
        const to = target - base.top;
        const x0 = Math.min(sentence.right + 10, view.right - 24) - base.left;
        const edge = view.right - base.left;
        const x1 = desk.left + end.x - 8 - base.left;
        const mid = (edge + x1) / 2;
        d = `M${x0} ${from}H${edge}C${mid} ${from} ${mid} ${to} ${x1} ${to}`;
      }
    }
    lineRef.current?.setAttribute("d", d);
  }, []);

  const onAnchor = useCallback((next: { x: number; y: number } | null) => {
    anchor.current = next;
    drawLine();
  }, [drawLine]);

  useEffect(drawLine, [active, messages, deskOpen, drawLine]);

  /* — submit — */
  const ask = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || !canSubmit || submitting) return;

      const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", content: q };
      const assistantMsg: ChatMessage = { id: `a-${Date.now()}`, role: "assistant", content: "", loading: true };
      const abort = new AbortController();
      request.current = abort;

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setInput("");
      inputRef.current?.focus({ preventScroll: true });
      setSubmitting(true);
      setRailOpen(false);
      // The books open once there is something to look up in them, so not for a greeting.
      const openBooks = () => {
        setDeskOpen(true);
        setRound((n) => n + 1);
      };
      if (recorded) openBooks();
      let opened = recorded;
      setFound(undefined);
      setEvidence(null);
      setActive(null);
      let pointed = false;
      follow.current = true;

      const update = (change: Partial<ChatMessage>) =>
        setMessages((prev) => prev.map((m) => (m.id === assistantMsg.id ? { ...m, ...change } : m)));
      try {
        const res: LiveAnswer = recorded
          ? await askQuestion({ question: q, model_id: selectedModel, precision: selectedPrecision, mode })
          : quoteExample(q, await askLive(q, liveHistory(messages), ({ text, sources, status }) => {
              if (sources.length && !opened) {
                opened = true;
                setFound(sources);
                openBooks();
              }
              update(text
                ? { content: text, streaming: true, loading: false, sources }
                : { status: sources.length ? "Ketemu. Menyusun jawaban…" : status });
              const first = pointed ? null : firstCited(text, sources);
              if (first) {
                pointed = true;
                showEvidence(`${assistantMsg.id}/${first.index}`, first.source, `${q} ${first.sentence}`);
              }
            }, abort.signal));
        update({ content: res.answer_text, response: res, loading: false, streaming: false });
        if (!pointed && !res.abstained && res.cited_sources.length) {
          const first = firstCited(res.answer_text, res.cited_sources, true);
          showEvidence(`${assistantMsg.id}/${first?.index ?? 0}`, first?.source ?? res.cited_sources[0],
            `${q} ${first?.sentence ?? ""}`);
        }
        if (!res.cited_sources.length) setDeskOpen(false); // nothing to read in the book
      } catch (err) {
        if (!pointed) setDeskOpen(false);
        update({ loading: false, streaming: false, ...(abort.signal.aborted
          ? { stopped: true }
          : { error: err instanceof Error ? err.message : "Jawaban gagal dimuat." }) });
      } finally {
        setSubmitting(false);
      }
    },
    [canSubmit, messages, recorded, selectedModel, selectedPrecision, mode, submitting, showEvidence],
  );

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    void ask(input);
  };

  const closeDesk = useCallback(() => {
    setDeskOpen(false);
    setActive(null);
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const newChat = () => {
    setMessages([]);
    setFound(undefined);
    setEvidence(null);
    closeDesk();
  };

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

  const takeGhost = () => {
    if (ghost) pickQuestion(ghost);
  };

  const last = messages.at(-1);
  const cited = submitting || recorded ? undefined : last?.response?.cited_sources[0]?.section_id;
  const next = cited ? followUps(cited, asked) : [];

  const newChatButton = (className: string) => messages.length > 0 && !submitting && (
    <button type="button" onClick={newChat} aria-label="Obrolan baru" title="Obrolan baru"
      className={cn("inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-slate-600 transition-colors duration-[var(--dur-quick)] hover:bg-[var(--inset-bg)] hover:text-slate-900", className)}>
      <SquarePen className="size-3.5" /> <span>Obrolan baru</span>
    </button>
  );

  const evidenceActive = railOpen && railTab === "evidence";

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="@container h-full">
    <div ref={stageRef} className="chat-stage" data-rail={railOpen ? "open" : "closed"} data-desk={deskOpen ? "open" : "closed"}>
      {/* -- Scrollable reading column -- */}
      <div ref={scrollRef} onScroll={drawLine} onWheel={() => { follow.current = false; }} onTouchMove={() => { follow.current = false; }}
        className="chat-thread @container/thread overflow-y-auto [overflow-wrap:anywhere]">
        <div className="chat-measure mx-auto flex min-h-full w-full flex-col px-5 pt-5 pb-8 @min-[28rem]/thread:px-9 @min-[28rem]/thread:pt-9">
          {messages.length === 0 ? (
            <EmptyState questions={pool.slice(0, 3)} onPick={pickQuestion} />
          ) : (
            <div className="space-y-10">
              {messages.map((msg, i) => msg.role === "assistant" && (
                <section key={msg.id} className="chat-turn">
                  <p data-question className="mb-3 whitespace-pre-wrap text-slate-500">{messages[i - 1]?.content}</p>
                  <div className="min-w-0">
                    <MessageEntry message={msg} question={messages[i - 1]?.content ?? ""} active={active}
                      onRetry={handleRetry} onOpenSource={openSource} onShow={showEvidence} />
                    {msg === last && next.length > 0 && (
                      <div className="mt-8">
                        <p className="text-[13px] text-slate-500">Tanyakan juga</p>
                        <ul className="mt-1">
                          {next.map((q) => (
                            <li key={q} className="border-b border-[var(--edge)]">
                              <button type="button" onClick={() => void ask(q)}
                                className="min-h-11 w-full py-2.5 text-left text-[15px] leading-snug text-slate-600 transition-colors duration-[var(--dur-quick)] hover:text-slate-900 active:text-slate-900">
                                {q}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </section>
              ))}
              {/* A narrow question box has no room for it. */}
              {newChatButton("-ml-3 @min-[28rem]/thread:hidden")}
            </div>
          )}
        </div>
      </div>

      <PageDesk open={deskOpen} onClose={closeDesk} typed={submitting ? messages.at(-2)?.content ?? "" : input} searching={submitting && !found} round={round} found={found} evidence={evidence}
        onClear={() => { setEvidence(null); setFound(undefined); setActive(null); }} onAnchor={onAnchor} />
      <svg aria-hidden className="desk-line"><path ref={lineRef} /></svg>

      {/* -- Question box -- */}
      <div className="chat-dock @container/dock">
        <form onSubmit={handleSubmit} className="chat-measure mx-auto border-t border-[var(--edge-strong)]">
          <div className="relative pt-3 pb-1">
            {ghost && (
              <div className="ghost-question">
                <span id="ghost-question">
                  <span className="sr-only">Contoh pertanyaan: </span>{ghost}<span className="sr-only">. Tekan Tab untuk memakainya.</span>
                </span>
                <button type="button" tabIndex={-1} onClick={takeGhost} aria-label="Pakai contoh ini">
                  <kbd>Tab</kbd><span>Pakai</span>
                </button>
              </div>
            )}
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => { setInput(e.target.value); setGhostHidden(false); }}
              onKeyDown={(e) => {
                if (e.key === "Tab" && !e.shiftKey && ghost) {
                  e.preventDefault();
                  takeGhost();
                } else if (e.key === "Escape" && ghost) {
                  setGhostHidden(true); // Tab moves on to the next control again
                } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="Tulis pertanyaan tentang peraturan akademik…"
              aria-label="Pertanyaan"
              aria-describedby={ghost ? "ghost-question" : undefined}
              data-ghost={ghost ? "" : undefined}
              className="max-h-36 min-h-10 w-full resize-none bg-transparent text-base leading-6 text-slate-900 [field-sizing:content] placeholder:text-slate-400 focus:outline-none data-ghost:placeholder:text-transparent"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              <Segmented size="xs" ariaLabel="Sumber jawaban" value={answerSource} onChange={setAnswerSource}
                options={[{ value: "live", label: "Tanya bebas" }, { value: "recorded", label: "Rekaman uji" }]} />
              {!recorded ? null : model && models ? (
                <>
                  <span className="hidden pl-1.5 text-xs text-slate-500 @md/dock:inline">Model:</span>
                  <ModelPicker models={models} value={selectedModel} onChange={(id) => { setLive(false); setSelectedModel(id); }} />
                  <span className="hidden px-1 text-xs text-slate-500 @md/dock:inline">Versi:</span>
                  {precisions.length > 1 ? (
                    <Segmented size="xs" ariaLabel="Presisi" value={selectedPrecision ?? model.precision}
                      options={precisions.map((p) => ({ value: p, label: VERSION_LABEL[p] ?? p }))} onChange={setSelectedPrecision} />
                  ) : <span className="text-xs font-medium">{selectedPrecision}</span>}
                  {canLive ? (
                    <Segmented size="xs" ariaLabel="Mode jawaban" value={mode} onChange={(v) => setLive(v === "live-hosted")}
                      options={[{ value: "replay", label: "Replay", disabled: !precisions.length }, { value: "live-hosted", label: "Live · Groq" }]} />
                  ) : mode !== "replay" && <ModeBadge mode={mode} />}
                </>
              ) : (
                <span role="status" className="px-2 text-xs text-slate-600">
                  {models ? <>Rekaman tidak bisa dimuat · <button type="button" onClick={() => setReload((n) => n + 1)}
                    className="underline">Coba lagi</button></> : "Memuat model…"}
                </span>
              )}
            </div>

            <div className="ml-auto flex items-center gap-1.5">
              {newChatButton("hidden @min-[26rem]/dock:inline-flex @max-[36rem]/dock:[&>span]:hidden")}
              <button
                type="button"
                onClick={() => (evidenceActive ? setRailOpen(false) : openEvidence())}
                aria-label="Cari Bukti Dokumen"
                aria-pressed={evidenceActive}
                className={cn(
                  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-medium transition-[background-color,color,scale] duration-[var(--dur-quick)] ease-out active:scale-[0.97] active:duration-[var(--dur-micro)]",
                  evidenceActive
                    ? "bg-[var(--inset-bg)] font-semibold text-slate-900"
                    : "text-slate-600 hover:bg-[var(--inset-bg)] hover:text-slate-900",
                )}
              >
                <Search className="size-3.5" />
                <span className="hidden @min-[25rem]/dock:inline">Cari bukti</span>
              </button>
              {/* One button for both, so the keyboard focus stays on it. */}
              <button
                type="submit"
                disabled={(!input.trim() || !canSubmit) && !submitting}
                onClick={submitting ? (e) => { e.preventDefault(); request.current?.abort(); } : undefined}
                className="btn-primary h-11 min-w-[7.25rem] shrink-0 rounded-xl px-5 text-sm"
              >
                {submitting ? <>Berhenti <Square className="size-3 fill-current" /></> : <>Tanya <ArrowUp className="size-3.5" /></>}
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
          className="chat-rail z-20 flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl"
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

function EmptyState({ questions, onPick }: { questions: string[]; onPick: (q: string) => void }) {
  const [books, setBooks] = useState<PagesInfo["books"]>([]);
  useEffect(() => {
    let active = true;
    void loadPages().then((info) => { if (active && info) setBooks(info.books); });
    return () => { active = false; };
  }, []);
  const place = (question: string) => {
    const section = sectionOf(question);
    const book = section && books.find((b) => b.sections[section]);
    return book ? `Dijawab di halaman ${book.sections[section][0] - (book.page_offset ?? 0)}` : "";
  };
  return (
    <div className="chat-empty my-auto">
      <div>
        <h2 className="font-editorial text-[clamp(2.25rem,10cqi,4.5rem)] leading-[1.02] font-normal tracking-[-0.025em] text-balance text-slate-900">
          Tanya peraturan akademik
        </h2>
        <p className="mt-4 max-w-[42ch] text-base leading-relaxed text-slate-500">
          Jawabannya dicari di buku panduan, lalu halamannya dibuka dan bagiannya ditandai.
        </p>
      </div>
      {/* Loose sheets, laid out like a hand of cards. The one you reach for comes up. */}
      <ul className="question-sheets">
        {questions.map((question) => (
          <li key={question}>
            <button
              type="button"
              onClick={() => onPick(question)}
            >
              <span>{question}</span>
              <small>{place(question)}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MessageEntry({
  message,
  question,
  active,
  onRetry,
  onOpenSource,
  onShow,
}: {
  message: ChatMessage;
  question: string;
  active: string | null;
  onRetry: (id: string) => void;
  onOpenSource: (sectionId: string, text: string) => void;
  onShow: (key: string, source: SourceCitation, query: string) => void;
}) {
  if (message.loading) {
    return (
      <p role="status" className="font-editorial py-1.5 text-[clamp(1.375rem,5.4cqi,1.75rem)] leading-[1.35] text-slate-500">
        {message.status ?? "Mencari di buku panduan…"}
      </p>
    );
  }
  if (message.stopped && !message.content) {
    return (
      <div>
        <p className="text-[15px] text-slate-500">Pencarian dihentikan.</p>
        <button type="button" onClick={() => onRetry(message.id)} className="btn-ghost mt-3 min-h-11">
          <RotateCcw className="size-3.5" /> Tanya lagi
        </button>
      </div>
    );
  }
  if (message.error) {
    return (
      <div>
        <p className="flex items-center gap-2 text-[15px] font-medium text-rose-700">
          <TriangleAlert className="size-4 shrink-0" /> {message.error}
        </p>
        <button type="button" onClick={() => onRetry(message.id)} className="btn-ghost mt-3 min-h-11">
          <RotateCcw className="size-3.5" /> Coba lagi
        </button>
      </div>
    );
  }
  return (
    <div>
      <AnswerCard
        content={message.content}
        response={message.response}
        streaming={message.streaming}
        streamedSources={message.sources}
        onOpenSource={onOpenSource}
        active={active?.startsWith(`${message.id}/`) ? Number(active.split("/")[1]) : null}
        onShow={(index, source, sentence) => onShow(`${message.id}/${index}`, source, `${question} ${sentence}`)}
      />
      {message.stopped && <p className="mt-3 text-[13px] text-slate-500">Dihentikan. Jawaban ini belum lengkap.</p>}
      {message.response?.mode === "evidence" && (
        <button type="button" onClick={() => onRetry(message.id)} className="btn-ghost mt-3 min-h-11">
          <RotateCcw className="size-3.5" /> Coba lagi
        </button>
      )}
    </div>
  );
}
