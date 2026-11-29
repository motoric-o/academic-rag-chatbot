import { useEffect, useMemo, useState } from "react";
import {
  fetchEvalQuestions,
  type EvalQuestionsResponse,
} from "./questionsClient";

const QUESTION_TYPES = [
  "factual",
  "numeric",
  "procedural",
  "multi_section",
  "conditional",
  "unanswerable",
  "ambiguous",
];

export function QuestionsPage() {
  const [data, setData] = useState<EvalQuestionsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [splitFilter, setSplitFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [annotatorFilter, setAnnotatorFilter] = useState("all");

  async function load() {
    setError(null);
    try {
      const res = await fetchEvalQuestions();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load eval questions");
    }
  }

  useEffect(() => {
    void load();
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

  if (error) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl p-6 text-sm text-slate-500">
        Loading eval questions...
      </div>
    );
  }

  if (!data.available) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {data.message ?? "data/eval/eval_set.jsonl is not available."}
        </div>
      </div>
    );
  }

  const annotators = Object.keys(data.by_annotator).sort();

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        {/* Header & Progress */}
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Eval Questions
              </h2>
              <p className="text-xs text-slate-500">
                Human-authored questions in <code>data/eval/eval_set.jsonl</code>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded bg-blue-50 px-2.5 py-1 font-medium text-blue-800">
                Dev: {data.dev_count}/{data.dev_target}
              </span>
              <span className="rounded bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Test: {data.test_count}/{data.test_target}
              </span>
              <button
                type="button"
                onClick={() => void load()}
                className="rounded border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50"
              >
                Refresh
              </button>
            </div>
          </div>

          {/* Type Mix & Annotator Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            {QUESTION_TYPES.map((t) => {
              const count = data.by_type[t] ?? 0;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(typeFilter === t ? "all" : t)}
                  className={`rounded-full border px-2.5 py-0.5 font-medium transition-colors ${
                    typeFilter === t
                      ? "border-blue-500 bg-blue-50 text-blue-800"
                      : count > 0
                        ? "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        : "border-dashed border-slate-200 bg-white text-slate-400"
                  }`}
                >
                  {t}: {count}
                </button>
              );
            })}
            <span className="mx-1 text-slate-300">|</span>
            {annotators.map((ann) => (
              <span
                key={ann}
                className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700"
              >
                Member {ann}: {data.by_annotator[ann]}
              </span>
            ))}
          </div>

          {/* Filters */}
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="search"
              aria-label="Search eval questions"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, question, gold answer, section ID..."
              className="min-w-60 flex-1 rounded border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
            <select
              aria-label="Filter by split"
              value={splitFilter}
              onChange={(e) => setSplitFilter(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All splits</option>
              <option value="dev">dev</option>
              <option value="test">test</option>
            </select>
            <select
              aria-label="Filter by annotator"
              value={annotatorFilter}
              onChange={(e) => setAnnotatorFilter(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="all">All annotators</option>
              {annotators.map((ann) => (
                <option key={ann} value={ann}>
                  Member {ann}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Questions List */}
        {filtered.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            No questions match the current filters.
          </p>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {item.id}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {item.split}
                    </span>
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      {item.type}
                    </span>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                      Member {item.annotator}
                    </span>
                  </div>
                  {item.answerable ? (
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      Answerable
                    </span>
                  ) : (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      Unanswerable (NOT_FOUND)
                    </span>
                  )}
                </div>

                <p className="mt-2.5 text-sm font-medium text-slate-900">
                  {item.question}
                </p>

                <div className="mt-2 rounded bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span className="font-semibold text-slate-600">Gold answer: </span>
                  {item.gold_answer}
                </div>

                {item.key_facts.length > 0 && (
                  <div className="mt-2.5 space-y-1">
                    <p className="text-[11px] font-medium text-slate-500">
                      Required Key Facts
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {item.key_facts.map((variants, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-emerald-200 bg-emerald-50/60 px-2 py-0.5 text-[11px] text-emerald-900"
                        >
                          <strong>#{idx + 1}:</strong> {variants.join(" / ")}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>Gold spans:</span>
                    {item.gold_spans.length === 0 ? (
                      <span className="text-slate-400">none</span>
                    ) : (
                      item.gold_spans.map((span, idx) => (
                        <span
                          key={idx}
                          className="rounded bg-blue-50 px-2 py-0.5 font-mono font-medium text-blue-700"
                        >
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
