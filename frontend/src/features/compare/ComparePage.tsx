// Owner: Member A (see docs/project_spec.md §0.2 & §12.2)
// Compare page: send the same question + identical cached context to 2-3 models side by side.

import { questionId } from "@/data/questionText";
import { useEffect, useState, useRef } from "react";
import { Check, RotateCcw } from "lucide-react";
import { getModels } from "../../api/client";
import { VERSION_LABEL, W4 } from "../../data/week4";
import type { AskResponse, CompareRequest, ModelInfo } from "../../api";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { TelemetryPanel } from "../telemetry";
import { compareModels } from "./compareClient";

const SAMPLE_QUESTIONS = W4.questions
  .filter((q) => ["test_a_02", "test_a_26", "test_b_01"].includes(q.qid));


export function ComparePage() {
  const [models, setModels] = useState<ModelInfo[]>();
  const [reload, setReload] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>(["qwen3-0.6b", "qwen3-4b"]);
  const [question, setQuestion] = useState(SAMPLE_QUESTIONS[0]?.question ?? "");
  const [preferredPrecision, setPrecision] = useState("4-bit");
  const local = models?.filter((m) => selectedIds.includes(m.id) && m.provider === "local") ?? [];
  const precisions = local[0]?.replay_precisions?.filter((p) =>
    local.every((m) => m.replay_precisions?.includes(p))) ?? [];
  const precision = precisions.includes(preferredPrecision) ? preferredPrecision : precisions[0];
  const ready = !!models && selectedIds.length >= 2 && (!local.length || !!precision);
  const mode = "replay" as const;
  const asked = W4.questions.find((q) => q.question === question.trim());
  const meaning = asked && questionId(asked.qid);
  const [output, setOutput] = useState<{
    request: CompareRequest;
    results: AskResponse[];
    isFallback?: boolean;
    error?: string;
  }>();
  const [isLoading, setIsLoading] = useState(false);
  // Answers stay on screen, under the question they belong to, until the next ones have arrived.
  const { results = [], isFallback, error } = output ?? {};
  const shownQuestion = output?.request.question;
  const shownMeaning = questionId(W4.questions.find((q) => q.question === shownQuestion)?.qid ?? "");
  const latest = useRef(0);

  useEffect(() => {
    let active = true;
    getModels().then((catalog) => {
      if (!active) return;
      const list = catalog.filter((m) => m.available_modes.includes("replay") && m.replay_precisions?.length);
      setModels(list);
      setSelectedIds((prev) =>
        prev.length >= 2 && prev.every((id) => list.some((m) => m.id === id))
          ? prev : list.slice(0, 2).map((m) => m.id),
      );
    });
    return () => {
      active = false;
    };
  }, [reload]);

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
    if (!q || !ready) return;
    const run = ++latest.current; // only the newest request may change the page
    const request = { question: q, model_ids: selectedIds, precision, mode };
    setIsLoading(true);
    try {
      const { data, isFallback } = await compareModels(request);
      if (run !== latest.current) return;
      if (!isFallback && data.results.some((result) => {
        const model = models?.find((m) => m.id === result.model);
        return !model || result.precision !== (model.provider === "groq" ? model.precision : precision);
      })) throw new Error("Presisi rekaman tidak sesuai dengan konfigurasi yang dipilih.");
      setOutput({ request, results: data.results, isFallback });
    } catch (err) {
      if (run !== latest.current) return;
      setOutput({ request, results: [], error: err instanceof Error ? err.message : "Perbandingan gagal." });
    } finally {
      if (run === latest.current) setIsLoading(false);
    }
  }

  // Another model or version answers the question that is already on screen.
  useEffect(() => {
    if (shownQuestion) void runCompare(shownQuestion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds, precision]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void runCompare();
  }

  return (
    <div className="@container space-y-5 [overflow-wrap:anywhere]">
      <section>
        <h2 className="font-editorial text-[clamp(1.9rem,3vw,2.5rem)] leading-tight text-slate-900">Perbandingan model</h2>
        <p className="mt-2 max-w-[58ch] text-[15px] leading-relaxed text-slate-500">
          Satu pertanyaan, beberapa jawaban berdampingan. Jawabannya diambil dari rekaman pengujian, yang memakai bahasa Inggris.
        </p>

        <p className="mt-8 text-[14px] text-slate-500">Pilih 2–3 model ({selectedIds.length}/3 terpilih)</p>
        <div className="mt-2 grid min-h-[365px] content-start grid-cols-1 gap-x-8 border-t @md:min-h-[209px] @min-[54rem]:min-h-[105px] border-[var(--edge)] @md:grid-cols-2 @min-[54rem]:grid-cols-4" role="group" aria-label="Models to compare">
          {models?.map((m) => {
            const checked = selectedIds.includes(m.id);
            const disabled = (!checked && selectedIds.length >= 3) || (checked && selectedIds.length <= 2);
            return (
              <button key={m.id} type="button" aria-pressed={checked} title={m.name} disabled={disabled} onClick={() => toggleModel(m.id)}
                className={cn("flex min-h-13 items-center gap-3 border-b border-[var(--edge)] text-left text-[15px] transition-[color,opacity] duration-[var(--dur-base)]",
                  checked ? "font-semibold text-slate-900" : "text-slate-600 hover:text-slate-900", disabled && !checked && "opacity-45")}>
                <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-[4px] border transition-colors duration-[var(--dur-quick)]",
                  checked ? "border-transparent bg-[var(--cta-bg)] text-[var(--cta-fg)]" : "border-[var(--edge-strong)] text-transparent")}>
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
                {m.name.split(" (")[0]}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex min-h-11 flex-wrap items-center gap-3 text-[14px] text-slate-500">
          {precision && precisions.length > 1 && (
            <>
              Versi Qwen
              <Segmented size="md" ariaLabel="Versi Qwen" value={precision} onChange={setPrecision}
                options={precisions.map((p) => ({ value: p, label: VERSION_LABEL[p] ?? p }))} />
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-2 @md:flex-row">
          <input
            type="text"
            aria-label="Pertanyaan untuk dibandingkan"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Tulis salah satu soal uji…"
            className="field h-11 min-w-0 rounded-2xl @md:flex-1 px-4 text-[15px]"
          />
          <button
            type="submit"
            disabled={!question.trim() || !ready}
            aria-busy={isLoading || undefined}
            aria-disabled={isLoading || undefined}
            className="btn-primary h-11 rounded-2xl px-5"
          >
            Bandingkan
          </button>
        </form>

        <p className="mt-2 min-h-[1.6em] text-[14px] text-slate-500">{meaning && `Artinya: ${meaning}`}</p>
        <div className="mt-4 flex flex-col items-start text-[14px]">
          {SAMPLE_QUESTIONS.map(({ qid, question: sample }) => (
            <button
              key={qid}
              type="button"
              disabled={!ready}
              onClick={() => {
                setQuestion(sample);
                void runCompare(sample);
              }}
              className="min-h-11 text-left text-slate-500 underline decoration-[var(--edge-strong)] underline-offset-4 hover:text-slate-900"
            >
              {questionId(qid)}
            </button>
          ))}
        </div>
      </section>

      {models && models.length < 2 && (
        <p role="alert" className="text-sm text-slate-600">
          Kurang dari dua model dengan rekaman tersedia.{" "}
          <button className="font-medium underline" onClick={() => setReload((n) => n + 1)}>Muat ulang daftar model</button>
        </p>
      )}
      {local.length > 0 && !precision && <p role="alert">Model yang dipilih tidak punya versi yang sama. Coba ganti salah satunya.</p>}
      {/* Recorded answers arrive at once; only a wait that can be felt is announced. */}
      {isLoading && <p role="status" className={cn("late-note text-[14px] text-slate-600", results.length > 0 && "sr-only")}>Mengambil jawaban…</p>}
      {error && <p role="alert" className="text-[15px] text-slate-800">{error}</p>}

      {isFallback && results.length > 0 && (
        <p role="status" className="text-[14px] text-slate-600">Ini contoh buatan untuk pengujian (SYNTHETIC_FIXTURE), bukan hasil model.</p>
      )}

      {results.length > 0 && (
        <div className="space-y-6 pt-2">
          <h3 className="font-editorial max-w-[40ch] text-[1.6rem] leading-tight text-slate-900">{shownMeaning ?? shownQuestion}</h3>
          <div className={cn("grid grid-cols-1 border-t border-[var(--edge-strong)]", results.length === 3 ? "@min-[52rem]:grid-cols-3" : "@xl:grid-cols-2")}>
            {results.map((res) => (
              <article
                key={res.model}
                className={cn("animate-rise border-b border-[var(--edge)] py-6", results.length === 3
                  ? "@min-[52rem]:border-b-0 @min-[52rem]:px-6 @min-[52rem]:first:pl-0 @min-[52rem]:not-first:border-l"
                  : "@xl:border-b-0 @xl:px-8 @xl:first:pl-0 @xl:not-first:border-l")}
              >
                <div>
                  <h4 className="text-[15px] font-semibold text-slate-900">{models?.find((x) => x.id === res.model)?.name.split(" (")[0] ?? res.model}</h4>
                  <p className="text-[14px] text-slate-500">{statusOf(res)}</p>
                  <div className="font-editorial mt-4 text-[1.2rem] leading-[1.5] text-slate-900">
                    {res.error ? (
                      <div className="space-y-3 font-sans text-[15px]">
                        <p>{res.error.message}</p>
                        <button type="button" onClick={() => void runCompare()} className="btn-ghost h-11">
                          <RotateCcw className="size-3" /> Coba lagi
                        </button>
                      </div>
                    ) : res.abstained ? (
                      <p>Model tidak menemukan jawabannya di buku panduan.</p>
                    ) : (
                      <p className="whitespace-pre-wrap">{res.answer_text}</p>
                    )}

                    {!res.error && !res.format_ok && res.raw_output && (
                      <details className="mt-3 font-sans text-[14px] text-slate-600">
                        <summary className="flex min-h-11 cursor-pointer items-center">Lihat tulisan asli model</summary>
                        <pre className="font-sans whitespace-pre-wrap">{res.raw_output}</pre>
                      </details>
                    )}
                  </div>
                </div>

                {res.cited_sources.length > 0 && (
                  <p className="mt-4 text-[14px] text-slate-500">
                    Dari pasal {[...new Set(res.cited_sources.map((src) => src.section_id))].join(", ")}
                  </p>
                )}
              </article>
            ))}
          </div>

          <details className="flat-panels border-y border-[var(--edge)]">
            <summary className="flex min-h-14 cursor-pointer items-center text-[15px] font-semibold text-slate-900">Kecepatan dan panjang jawaban</summary>
            <p className="mb-4 max-w-[62ch] text-[14px] text-slate-500">Diukur di komputer dan layanan yang berbeda, jadi angkanya tidak bisa dibandingkan langsung.</p>
          <TelemetryPanel
            results={results}
            isReplayFallback={isFallback}
            title="Telemetri perbandingan"
          />
          </details>
        </div>
      )}
    </div>
  );
}

function statusOf(res: AskResponse) {
  if (res.error) return `Gagal menjawab (${res.error.code})`;
  if (!res.format_ok) return "Jawaban tidak menyebut pasal";
  return res.abstained ? "Tidak menemukan jawaban" : "Menjawab";
}
