import { useEffect, useMemo, useRef, useState } from "react";
import { ListChecks, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { fetchEvalQuestions, type EvalQuestionsResponse } from "./questionsClient";

const QUESTION_TYPES = [
  "factual",
  "numeric",
  "procedural",
  "multi_section",
  "conditional",
  "unanswerable",
  "ambiguous",
];

function Goal({ label, count, target, tone }: { label: string; count: number; target: number; tone: string }) {
  const pct = target > 0 ? Math.min(100, (count / target) * 100) : 0;
  return (
    <div className="frost-inset min-w-28 sm:min-w-40 rounded-2xl px-3.5 py-2.5">
      <span className="text-xs font-semibold text-slate-800 tabular-nums">
        {label}: {count}/{target}
      </span>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface/70">
        <div className={cn("h-full origin-left animate-reveal-x rounded-full", tone)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function QuestionsPage() {
  const [data, setData] = useState<EvalQuestionsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [splitFilter, setSplitFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [annotatorFilter, setAnnotatorFilter] = useState("all");
  const searchRef = useRef<HTMLInputElement>(null);

  async function load() {
    setError(null);
    try {
      setData(await fetchEvalQuestions());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load eval questions");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  // "/" focuses search (desktop shortcut), unless typing in a field already.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !searchRef.current || searchRef.current.closest("[inert]")) return;
      if (e.key !== "/" || el.closest("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.questions.filter((item) => {
      if (splitFilter !== "all" && item.split !== splitFilter) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (annotatorFilter !== "all" && item.annotator !== annotatorFilter) return false;
      if (q) {
        const spans = item.gold_spans.map((s) => s.section_id).join(" ");
        const hay = `${item.id} ${item.question} ${item.gold_answer} ${spans} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, search, splitFilter, typeFilter, annotatorFilter]);

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  if (!data) {
    return (
      <div className="mx-auto flex max-w-4xl items-center gap-2 p-6 text-sm text-slate-500">
        <LoaderCircle className="size-4 animate-spin text-blue-500 [animation-duration:1.4s]" />
        Loading eval questions...
      </div>
    );
  }

  if (!data.available) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-2xl bg-amber-50/85 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          {data.message ?? "data/eval/eval_set.jsonl is not available."}
        </div>
      </div>
    );
  }

  const annotators = Object.keys(data.by_annotator).sort();
  const activeTokens = [
    typeFilter !== "all" && { key: "type", label: `Tipe: ${typeFilter}`, clear: () => setTypeFilter("all") },
    splitFilter !== "all" && { key: "split", label: `Split: ${splitFilter}`, clear: () => setSplitFilter("all") },
    annotatorFilter !== "all" && {
      key: "ann",
      label: `Anotator: Member ${annotatorFilter}`,
      clear: () => setAnnotatorFilter("all"),
    },
    search.trim() && { key: "q", label: `Cari: “${search.trim()}”`, clear: () => setSearch("") },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-4 px-3 pt-2 pb-8 sm:px-6">
        {/* Header & progress */}
        <section className="frost rounded-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--edge)] bg-[var(--inset-bg)] text-slate-900">
                <ListChecks className="size-4.5" strokeWidth={1.75} />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-editorial text-[28px] leading-tight text-slate-900">Eval Questions</h2>
                  {data.offline_fallback && (
                    <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-800">
                      Data bawaan · {data.dev_count} dev + {data.test_count} test
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {data.offline_fallback
                    ? "Skenario Member D dan soal uji Week 4. Daftar dev dan fakta kunci tidak lengkap."
                    : "Pertanyaan tim dari data/eval/eval_set.jsonl."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Goal label="Dev" count={data.dev_count} target={data.dev_target} tone="bg-blue-600" />
              <Goal label="Test" count={data.test_count} target={data.test_target} tone="bg-slate-700" />
              <button type="button" onClick={() => void load()} className="btn-ghost h-9 rounded-xl" aria-label="Refresh">
                <RefreshCw className="size-3.5" /> Refresh
              </button>
            </div>
          </div>

          {/* Filter token bar */}
          <div className="mt-5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter tipe soal">
            {QUESTION_TYPES.map((t) => {
              const count = data.by_type[t] ?? 0;
              const active = typeFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${t}: ${count}`}
                  onClick={() => setTypeFilter(active ? "all" : t)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border py-1 pr-1 pl-3 text-xs font-medium transition-[background-color,color,border-color,scale] duration-[var(--dur-quick)] ease-out active:scale-[0.97] active:duration-[var(--dur-micro)]",
                    active
                      ? "border-transparent bg-[var(--cta-bg)] text-[var(--cta-fg)]"
                      : count > 0
                        ? "border-[var(--edge)] bg-[var(--frost-bg)] text-slate-700 hover:border-[var(--edge-strong)]"
                        : "border-dashed border-[var(--edge)] text-slate-400 hover:border-[var(--edge-strong)]",
                  )}
                >
                  {t}
                  <span
                    className={cn(
                      "min-w-5 rounded-full px-1.5 text-center font-mono text-[10px] tabular-nums",
                      active ? "bg-white/20 dark:bg-black/12" : "bg-[var(--inset-bg)]",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            <span aria-hidden className="mx-1.5 h-4 w-px bg-slate-900/10" />
            {annotators.map((ann) => (
              <span key={ann} className="rounded-full bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
                Member {ann}: {data.by_annotator[ann]}
              </span>
            ))}
          </div>

          {/* Search + segmented filters */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-0 flex-[1_1_18rem]">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="search"
                aria-label="Search eval questions"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, question, gold answer, section ID..."
                className="field py-2 pr-10 pl-8 text-xs"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md bg-surface/80 px-1.5 font-mono text-[10px] text-slate-400 ring-1 ring-slate-900/10">
                /
              </kbd>
            </div>
            <Segmented
              ariaLabel="Filter by split"
              value={splitFilter}
              onChange={setSplitFilter}
              options={[
                { value: "all", label: "All splits" },
                { value: "dev", label: "dev" },
                { value: "test", label: "test" },
              ]}
            />
            <Segmented
              ariaLabel="Filter by annotator"
              value={annotatorFilter}
              onChange={setAnnotatorFilter}
              options={[
                { value: "all", label: "All annotators" },
                ...annotators.map((ann) => ({ value: ann, label: `Member ${ann}` })),
              ]}
            />
          </div>

          {activeTokens.length > 0 && (
            <div className="mt-3 flex animate-fade flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">{filtered.length} cocok ·</span>
              {activeTokens.map((tok) => (
                <button
                  key={tok.key}
                  type="button"
                  onClick={tok.clear}
                  title={tok.label}
                  className="group inline-flex max-w-full animate-pop items-center gap-1 rounded-lg bg-blue-600/10 py-0.5 pr-1 pl-2 text-[11px] font-medium text-blue-800 transition-colors duration-300 hover:bg-blue-600/15"
                >
                  <span className="truncate">{tok.label}</span>
                  <X className="size-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Questions */}
        {filtered.length === 0 ? (
          <p className="frost rounded-3xl p-8 text-center text-sm text-slate-500">No questions match the current filters.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="frost rounded-2xl p-5 [contain-intrinsic-size:auto_20rem] [content-visibility:auto] [overflow-wrap:anywhere]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/5 pb-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-slate-900">{item.id}</span>
                    <span className="rounded-md bg-slate-900/5 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {item.split}
                    </span>
                    <span className="rounded-md bg-blue-600/10 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
                      {item.type}
                    </span>
                    <span className="rounded-md bg-indigo-500/10 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700">
                      Member {item.annotator}
                    </span>
                  </div>
                  {item.answerable ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Answerable
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      Unanswerable (NOT_FOUND)
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm leading-snug font-semibold text-slate-900">{item.question}</p>

                <div className="frost-inset mt-2.5 rounded-xl px-3 py-2 text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold text-slate-500">Gold answer: </span>
                  {item.gold_answer}
                </div>

                {item.key_facts.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-500">Required Key Facts</p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.key_facts.map((variants, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-emerald-50/90 px-2 py-0.5 text-[11px] text-emerald-900 ring-1 ring-emerald-200/80"
                        >
                          <strong>#{idx + 1}:</strong> {variants.join(" / ")}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>Gold spans:</span>
                    {item.gold_spans.length === 0 ? (
                      <span className="text-slate-400">none</span>
                    ) : (
                      item.gold_spans.map((span, idx) => (
                        <span key={idx} className="rounded-md bg-blue-600/10 px-1.5 py-0.5 font-mono font-medium text-blue-700">
                          §{span.section_id}
                          {span.paragraph ? ` (${span.paragraph})` : ""}
                        </span>
                      ))
                    )}
                  </div>
                  {item.notes && <span className="italic">{item.notes}</span>}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
