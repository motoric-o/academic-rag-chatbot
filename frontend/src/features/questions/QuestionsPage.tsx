import { useEffect, useMemo, useRef, useState } from "react";
import { questionId } from "@/data/questionText";
import { LoaderCircle, Search } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { Segmented } from "@/components/ui/segmented";
import { QTYPE_LABEL, QTYPE_ORDER } from "@/data/week4";
import { fetchEvalQuestions, type EvalQuestionsResponse } from "./questionsClient";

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
        <LoaderCircle className="size-4 animate-spin [animation-duration:1.4s]" />
        Memuat soal…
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
  const narrowed = typeFilter !== "all" || splitFilter !== "all" || annotatorFilter !== "all" || !!search.trim();

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8">
        <h2 className="font-editorial text-[clamp(1.9rem,3vw,2.5rem)] leading-tight text-slate-900">Bank soal</h2>
        <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-slate-500">
          Pertanyaan yang dipakai untuk menguji, lengkap dengan jawaban yang seharusnya. Model diuji dalam bahasa Inggris; terjemahannya hanya untuk membantu membaca. Latihan {data.dev_count} dari {data.dev_target} soal, ujian {data.test_count} dari {data.test_target} soal.
          {data.offline_fallback && " Server sedang tidak tersambung, jadi yang tampil hanya sebagian data bawaan."}
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <div className="relative min-w-0 flex-[1_1_18rem]">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              type="search"
              aria-label="Cari soal"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari pertanyaan, jawaban, atau pasal…"
              className="field h-11 pr-3 pl-10 text-[15px]"
            />
          </div>
          <Segmented
            ariaLabel="Kelompok soal"
            size="md"
            value={splitFilter}
            onChange={setSplitFilter}
            options={[
              { value: "all", label: "Semua" },
              { value: "dev", label: "Latihan" },
              { value: "test", label: "Ujian" },
            ]}
          />
          <select aria-label="Pembuat soal" value={annotatorFilter} onChange={(e) => setAnnotatorFilter(e.target.value)} className="field h-11 w-auto text-[14px]">
            <option value="all">Semua pembuat</option>
            {annotators.map((ann) => <option key={ann} value={ann}>Anggota {ann} ({data.by_annotator[ann]})</option>)}
          </select>
        </div>

        <div className="mt-3 -ml-2.5 flex flex-wrap text-[14px]" role="group" aria-label="Jenis soal">
          {QTYPE_ORDER.map((t) => (
            <button key={t} type="button" aria-pressed={typeFilter === t} aria-label={`${QTYPE_LABEL[t]}: ${data.by_type[t] ?? 0}`}
              onClick={() => setTypeFilter(typeFilter === t ? "all" : t)} className="version-button">
              {QTYPE_LABEL[t]} <span className="text-slate-500 tabular-nums">{data.by_type[t] ?? 0}</span>
            </button>
          ))}
        </div>

        <p className="mt-6 min-h-6 text-[14px] text-slate-500" role="status">
          {filtered.length} soal{narrowed && " cocok"}
        </p>
        {filtered.length === 0 ? (
          <p className="border-t border-[var(--edge)] py-10 text-[15px] text-slate-600">Tidak ada soal yang cocok. Coba kata lain atau lepas saringannya.</p>
        ) : (
          <ul className="border-t border-[var(--edge)]">
            {filtered.map((item) => (
              <li key={item.id} className="grid gap-x-10 gap-y-2 border-b border-[var(--edge)] py-6 [contain-intrinsic-size:auto_11rem] [content-visibility:auto] [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
                <div>
                  <h3 lang={questionId(item.id) ? undefined : "en"} className="font-editorial text-[1.3rem] leading-snug text-slate-900">{questionId(item.id) ?? item.question}</h3>
                  {questionId(item.id) && <p lang="en" className="mt-1.5 max-w-[60ch] text-[14px] leading-relaxed text-slate-500">{item.question}</p>}
                </div>
                <div className="text-[15px] leading-relaxed text-slate-700">
                  <p>{item.answerable ? item.gold_answer : "Tidak dibahas di buku. Model seharusnya mengatakannya."}</p>
                  <details className="mt-1 text-[14px] text-slate-500">
                    <summary className="flex min-h-11 cursor-pointer items-center">
                      {QTYPE_LABEL[item.type] ?? item.type}
                      {item.gold_spans.length > 0 && `, pasal ${[...new Set(item.gold_spans.map((s) => s.section_id))].join(", ")}`}
                    </summary>
                    <div className="space-y-2 pb-1">
                      {item.key_facts.length > 0 && (
                        <div>
                          Harus ada di jawaban:
                          <ul className="list-disc pl-5">{item.key_facts.map((v, i) => <li key={i}>{v.join(" / ")}</li>)}</ul>
                        </div>
                      )}
                      {item.notes && <p>Catatan: {item.notes}</p>}
                      <p>Kode {item.id}, dibuat anggota {item.annotator}.</p>
                    </div>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
