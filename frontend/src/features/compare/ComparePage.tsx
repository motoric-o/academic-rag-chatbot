// Owner: Member A (see docs/project_spec.md §0.2 & §12.2)
// Compare page: send the same question + identical cached context to 2-3 models side by side.

import { useEffect, useState } from "react";
import { Check, Cloud, Cpu, GitCompareArrows, LoaderCircle, RotateCcw, Timer, TriangleAlert, Trophy } from "lucide-react";
import { getModels } from "../../api";
import type { AskResponse, ModelInfo } from "../../api";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { TelemetryPanel } from "../telemetry";
import { compareModels } from "./compareClient";

type RunMode = "replay" | "live-hosted" | "live-local";

const SAMPLE_QUESTIONS = [
  "How long may academic leave last?",
  "What are the campus parking rules?",
  "Compare format compliance for academic leave rules",
];

const MODE_OPTIONS: { value: RunMode; label: string; title: string }[] = [
  { value: "replay", label: "Replay", title: "Putar ulang hasil tersimpan" },
  { value: "live-hosted", label: "Live · Groq", title: "Jalankan langsung di server Groq" },
  { value: "live-local", label: "Live · Lokal", title: "Jalankan langsung di GPU lokal" },
];

function paramsLabel(m: ModelInfo) {
  if (m.params_total_b === null) return "";
  return m.params_active_b !== null && m.params_active_b !== m.params_total_b
    ? `${m.params_total_b}B (${m.params_active_b}B active)`
    : `${m.params_total_b}B`;
}

export function ComparePage() {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>(["qwen3-0.6b", "qwen3-4b"]);
  const [question, setQuestion] = useState(SAMPLE_QUESTIONS[0]);
  const [precision, setPrecision] = useState("4-bit");
  const [mode, setMode] = useState<RunMode>("replay");
  const [results, setResults] = useState<AskResponse[]>([]);
  const [isFallback, setIsFallback] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getModels().then((list) => {
      if (!active) return;
      setModels(list);
      if (list.length >= 2) {
        setSelectedIds((prev) => {
          const valid = prev.filter((id) => list.some((m) => m.id === id));
          return valid.length >= 2 ? valid : [list[0].id, list[1].id];
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  function toggleModel(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 2) return prev; // Enforce minimum of 2 models (§12.1)
        return prev.filter((m) => m !== id);
      }
      if (prev.length >= 3) return prev; // Enforce maximum of 3 models (§12.1)
      return [...prev, id];
    });
  }

  async function runCompare(overrideQuestion?: string) {
    const q = (overrideQuestion ?? question).trim();
    if (!q || selectedIds.length < 2) return;
    setIsLoading(true);
    try {
      const response = await compareModels({ question: q, model_ids: selectedIds, precision, mode });
      setResults(response.data.results);
      setIsFallback(response.isFallback);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runCompare();
  }

  const abstainedCount = results.filter((r) => r.abstained).length;
  const formatFailCount = results.filter((r) => !r.format_ok && !r.error).length;
  const errorCount = results.filter((r) => r.error !== null).length;
  const fastest = results.length > 0 ? results.reduce((a, b) => (a.latency_s <= b.latency_s ? a : b)) : null;

  return (
    <div className="space-y-5">
      {/* -- Setup card -- */}
      <section className="frost rounded-3xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-[0_8px_20px_-8px_rgb(37_99_235/0.6)]">
              <GitCompareArrows className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Model Compare</h2>
              <p className="text-xs text-slate-500">
                Send the same question and identical cached context to 2–3 models side by side.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Segmented
              size="sm"
              ariaLabel="Precision"
              value={precision}
              onChange={setPrecision}
              options={["4-bit", "8-bit", "fp16"].map((p) => ({ value: p, label: p }))}
            />
            <Segmented
              size="sm"
              ariaLabel="Execution mode"
              value={mode}
              onChange={setMode}
              options={MODE_OPTIONS}
            />
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Select 2–3 models ({selectedIds.length}/3 selected)
            </span>
            <span className="flex gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={cn(
                    "h-1.5 w-6 rounded-full transition-colors duration-500 ease-soft",
                    i < selectedIds.length ? "bg-blue-500" : "bg-slate-300/60",
                  )}
                />
              ))}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="Models to compare">
            {models.map((m) => {
              const checked = selectedIds.includes(m.id);
              const disabled = (!checked && selectedIds.length >= 3) || (checked && selectedIds.length <= 2);
              const hosted = m.provider === "groq";
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={checked}
                  disabled={disabled}
                  onClick={() => toggleModel(m.id)}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-2xl p-3 text-left transition-[background-color,box-shadow,opacity] duration-300 ease-soft",
                    checked
                      ? "bg-surface shadow-[inset_0_1px_0_var(--hl),0_0_0_1.5px_rgb(59_130_246/0.7),0_10px_24px_-14px_rgb(37_99_235/0.55)]"
                      : "frost-inset hover:bg-surface/80",
                    disabled && !checked && "cursor-not-allowed opacity-45",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-xl",
                      hosted ? "bg-violet-100 text-violet-600" : "bg-sky-100 text-blue-600",
                    )}
                  >
                    {hosted ? <Cloud className="size-4" /> : <Cpu className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-slate-900">{m.name}</span>
                    {paramsLabel(m) && <span className="block text-[11px] text-slate-500">{paramsLabel(m)}</span>}
                  </span>
                  <span
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-full transition-[background-color,opacity,transform] duration-300 ease-glide",
                      checked ? "scale-100 bg-blue-600 text-white opacity-100" : "scale-75 opacity-0",
                    )}
                  >
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex gap-2">
          <input
            type="text"
            aria-label="Comparison question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Enter a regulation question to compare models..."
            className="field h-11 flex-1 rounded-2xl px-4 text-[15px]"
          />
          <button
            type="submit"
            disabled={isLoading || !question.trim() || selectedIds.length < 2}
            className="btn-primary h-11 rounded-2xl px-5"
          >
            {isLoading ? "Comparing..." : "Compare"}
            {isLoading && <LoaderCircle className="size-4 animate-spin [animation-duration:1.4s]" />}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-slate-400">Coba:</span>
          {SAMPLE_QUESTIONS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setQuestion(sample);
                void runCompare(sample);
              }}
              className="rounded-full bg-surface/60 px-2.5 py-1 text-[11px] text-slate-600 ring-1 ring-slate-900/5 transition-colors duration-300 hover:bg-surface hover:text-slate-900"
            >
              {sample}
            </button>
          ))}
        </div>
      </section>

      {isFallback && results.length > 0 && (
        <div
          role="status"
          className="flex animate-fade items-center gap-2 rounded-2xl bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900 ring-1 ring-amber-200/80"
        >
          <TriangleAlert className="size-3.5 shrink-0" />
          Showing canned replay fixture data (backend API offline or mock mode enabled).
        </div>
      )}

      {results.length === 0 && !isLoading && (
        <TelemetryPanel title="Contoh telemetri (data contoh sebelum dijalankan)" />
      )}

      {results.length > 0 && (
        <div className="space-y-5">
          {/* Summary bento */}
          <div className="grid grid-cols-5 gap-3">
            <Stat label="Models" value={String(results.length)} />
            <Stat label="Abstained" value={`${abstainedCount}/${results.length}`} />
            <Stat
              label="Format failures"
              value={String(formatFailCount)}
              tone={formatFailCount > 0 ? "text-amber-700" : undefined}
            />
            <Stat label="Service errors" value={String(errorCount)} tone={errorCount > 0 ? "text-rose-700" : undefined} />
            {fastest && (
              <Stat
                label="Fastest"
                value={`${fastest.latency_s.toFixed(2)}s`}
                sub={fastest.model}
                icon={<Timer className="size-3.5" />}
              />
            )}
          </div>

          <div className={cn("grid gap-4", results.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {results.map((res, i) => (
              <article
                key={`${res.model}-${res.precision}`}
                className="frost lift flex animate-rise flex-col justify-between rounded-3xl p-5"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-slate-900/5 pb-3">
                    <div className="min-w-0">
                      <h3 className="flex items-center gap-1.5 truncate text-sm font-semibold text-slate-900">
                        {res.model}
                        {fastest === res && results.length > 1 && (
                          <Trophy className="size-3.5 shrink-0 text-amber-500" aria-label="Tercepat" />
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {res.precision} · {res.mode}
                      </p>
                    </div>
                    <StatusChip res={res} />
                  </div>

                  <div className="mt-3 text-sm text-slate-800">
                    {res.error ? (
                      <div className="space-y-2 rounded-2xl bg-rose-50/80 p-3 text-xs text-rose-800 ring-1 ring-rose-200/80">
                        <p className="font-medium">{res.error.message}</p>
                        <button type="button" onClick={() => void runCompare()} className="btn-ghost text-rose-700">
                          <RotateCcw className="size-3" /> Retry
                        </button>
                      </div>
                    ) : res.abstained ? (
                      <p className="frost-inset rounded-xl px-3 py-2 font-mono text-xs text-slate-700">
                        NOT_FOUND — Context does not contain the answer.
                      </p>
                    ) : (
                      <p className="leading-relaxed whitespace-pre-wrap">{res.answer_text}</p>
                    )}

                    {!res.error && !res.format_ok && res.raw_output && (
                      <details className="group mt-2 rounded-xl bg-amber-50/80 p-2.5 text-xs text-amber-900 ring-1 ring-amber-200/80">
                        <summary className="cursor-pointer font-semibold">Inspect raw output</summary>
                        <pre className="mt-1.5 font-mono text-[11px] whitespace-pre-wrap">{res.raw_output}</pre>
                      </details>
                    )}
                  </div>
                </div>

                {res.cited_sources.length > 0 && (
                  <div className="mt-4 border-t border-slate-900/5 pt-3">
                    <p className="text-[11px] font-medium text-slate-500">Citations</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {res.cited_sources.map((src) => (
                        <span
                          key={`${src.passage_idx}-${src.section_id}`}
                          title={src.text}
                          className="rounded-md bg-blue-600/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-700"
                        >
                          [{src.passage_idx}] §{src.section_id}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>

          <TelemetryPanel
            results={results}
            isReplayFallback={isFallback}
            isLoading={isLoading}
            title="Comparison Telemetry"
          />
        </div>
      )}
    </div>
  );
}

function StatusChip({ res }: { res: AskResponse }) {
  const base = "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold";
  if (res.error) return <span className={cn(base, "bg-rose-100 text-rose-700")}>{res.error.code}</span>;
  if (!res.format_ok) return <span className={cn(base, "bg-amber-100 text-amber-800")}>Format Failure</span>;
  if (res.abstained) return <span className={cn(base, "bg-slate-200/80 text-slate-700")}>Abstained (NOT_FOUND)</span>;
  return <span className={cn(base, "bg-emerald-100 text-emerald-700")}>Grounded</span>;
}

function Stat({
  label,
  value,
  sub,
  tone,
  icon,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="frost animate-rise rounded-2xl px-4 py-3">
      <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
        {icon}
        {label}
      </p>
      <p className={cn("mt-1 text-xl font-semibold tracking-tight text-slate-900 tabular-nums", tone)}>{value}</p>
      {sub && <p className="truncate text-[11px] text-slate-500">{sub}</p>}
    </div>
  );
}
