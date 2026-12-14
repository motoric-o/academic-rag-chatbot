/**
 * EvaluationDashboardPage — human accuracy evaluation (frosted bento dashboard).
 *
 * - Bento statistics, all computed from MEMBER_D_SCENARIOS + ratings state
 *   (no placeholder deltas or sample KPIs).
 * - Scenario list → detail inspector with document segmentation
 *   (§Bab · Paragraf P# · Kalimat S# · halaman), ID/EN question, gold answer.
 * - Multi-granularity evidence search (Paragraf · Kata Kunci · Kalimat).
 * - chatcn Questionnaire for human scoring + structured CSV export.
 *
 * Switching scenarios swaps content in place (no remount fade → no blink).
 *
 * Owner: Member D.
 */

import { useEffect, useMemo, useState } from "react";
import {
  BookMarked,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  Search,
  ShieldAlert,
  ShieldCheck,
  TextQuote,
  UserRound,
  WholeWord,
} from "lucide-react";
import { MEMBER_D_SCENARIOS, type MemberDScenario } from "../../data/memberDScenarios";
import {
  Questionnaire,
  type QuestionnaireAnswers,
  type QuestionnaireQuestion,
} from "../../components/ui/questionnaire";
import type { SearchGranularity } from "../../api/documentIndex";
import { Segmented } from "@/components/ui/segmented";
import { useCountUp } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Filter = "all" | "answerable" | "unanswerable";

const SCORE_LABEL: Record<number, { text: string; tone: string }> = {
  2: { text: "100% Sesuai Regulasi", tone: "text-emerald-600" },
  1: { text: "50% Sebagian Benar", tone: "text-amber-600" },
  0: { text: "0% Halusinasi", tone: "text-rose-600" },
};

const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;

export function EvaluationDashboardPage() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("dev_d_01");
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [questionnaireAnswers, setQuestionnaireAnswers] = useState<Record<string, QuestionnaireAnswers>>({});
  const [copyStatus, setCopyStatus] = useState("");

  // Evidence search (Paragraf · Kata Kunci · Kalimat)
  // Keep the questionnaire visible while the evidence index loads.
  const [index, setIndex] = useState<typeof import("../../api/documentIndex") | null>();
  useEffect(() => {
    import("../../api/documentIndex").then(setIndex).catch(() => setIndex(null));
  }, []);
  const [granularity, setGranularity] = useState<SearchGranularity>("paragraph");
  const [query, setQuery] = useState<{ id: string; text: string }>();

  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MEMBER_D_SCENARIOS.filter((s) => {
      if (activeFilter === "answerable" && !s.answerable) return false;
      if (activeFilter === "unanswerable" && s.answerable) return false;
      if (!q) return true;
      return [s.title, s.scenarioCode, s.questionId, s.question].some((x) => x.toLowerCase().includes(q));
    });
  }, [activeFilter, searchQuery]);

  const selectedScenario = filteredScenarios.find((s) => s.id === selectedScenarioId)
    ?? filteredScenarios[0] ?? MEMBER_D_SCENARIOS[0];
  const ev = selectedScenario.evidence[0];
  const evidenceQuery = query?.id === selectedScenario.id ? query.text : selectedScenario.suggestedKeywords[0] ?? "";

  const evidenceHits = useMemo(() => {
    const q = evidenceQuery.trim();
    return q && index ? index.searchHandbookEvidence(q, granularity, 4) : [];
  }, [index, evidenceQuery, granularity]);

  const wordFrequencies = useMemo(
    () => (index && granularity === "word" && evidenceQuery.trim() ? index.getWordFrequencySummary(evidenceQuery) : []),
    [index, evidenceQuery, granularity],
  );

  /* ---- statistics (all derived) ---- */
  const total = MEMBER_D_SCENARIOS.length;
  const scores = Object.values(ratings);
  const avgScore = scores.reduce((a, v) => a + v, 0) / (scores.length || 1);
  const faithfulnessPct = Math.round((avgScore / 2) * 100);
  const dist = [2, 1, 0].map((v) => ({ v, n: scores.filter((x) => x === v).length }));
  const answerable = MEMBER_D_SCENARIOS.filter((s) => s.answerable);
  const guardrail = MEMBER_D_SCENARIOS.filter((s) => !s.answerable);
  const guardrailRated = guardrail.filter((s) => ratings[s.id] !== undefined);
  const guardrailPassed = guardrailRated.filter((s) => ratings[s.id] === 2).length;
  const validated = scores.length;
  const typeMix = Object.entries(
    MEMBER_D_SCENARIOS.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.type]: (acc[s.type] ?? 0) + 1 }), {}),
  );

  const animatedPct = useCountUp(faithfulnessPct);
  const animatedAvg = useCountUp(avgScore);

  const questionnaireQuestions: QuestionnaireQuestion[] = useMemo(
    () => [
      {
        id: "accuracy_score",
        type: "single",
        title: `Beri Skor Akurasi untuk [${selectedScenario.scenarioCode}]`,
        description: `Bandingkan jawaban AI dengan Ground Truth Resmi (§Bab · P# · S#): "${selectedScenario.title}"`,
        options: [
          {
            id: "2",
            label: "2 — Benar & Lengkap (Akurat 100%)",
            description: "Semua fakta numerik, nomor SK, dan batas regulasi tepat sesuai buku panduan.",
          },
          {
            id: "1",
            label: "1 — Sebagian Benar (50%)",
            description: "Informasi pokok benar tapi ada syarat atau nomor SK yang terlewat.",
          },
          {
            id: "0",
            label: "0 — Salah / Halusinasi (0%)",
            description: "Informasi keliru, mengarang angka, atau gagal menolak pada soal unanswerable.",
          },
        ],
        required: true,
      },
      {
        id: "compliance_checklist",
        type: "multi",
        title: "Checklist Validasi Pemisahan Dokumen",
        description: "Tandai elemen segmentasi dokumen yang telah diverifikasi:",
        allowOther: true,
        placeholder: "Catatan faktor pemisahan lain…",
        options: [
          { id: "par_verified", label: "Nomor Paragraf (P#) Teridentifikasi dengan Benar" },
          { id: "sent_verified", label: "Indeks Kalimat (S#) Mengandung Fakta Kunci (Key Facts)" },
          { id: "page_matched", label: "Halaman PDF Sesuai dengan Dokumen Sumber Asli" },
          { id: "guardrail_ok", label: "Jawaban Memenuhi Guardrail Anti-Halusinasi" },
        ],
      },
      {
        id: "evaluator_feedback",
        type: "text",
        title: "Catatan Evaluator / Human Reviewer",
        placeholder: "Tuliskan catatan verifikasi spesifik terhadap paragraf/kalimat buku panduan…",
      },
    ],
    [selectedScenario],
  );

  function selectScenario(sc: MemberDScenario) {
    setSelectedScenarioId(sc.id);
    setQuery(undefined);
  }

  const handleQuestionnaireSubmit = (answers: QuestionnaireAnswers) => {
    const choice = answers.accuracy_score?.choices?.[0];
    if (!choice || !["0", "1", "2"].includes(choice)) return;
    setQuestionnaireAnswers((prev) => ({ ...prev, [selectedScenario.id]: answers }));
    setRatings((prev) => ({ ...prev, [selectedScenario.id]: Number(choice) }));
  };

  const handleExportCSV = () => {
    const headers = [
      "qid", "code", "title", "persona", "type", "section_id", "paragraph_id", "sentence_id",
      "page", "question_id", "question_en", "gold_answer", "rating", "faithfulness_pct",
    ];
    const rows = MEMBER_D_SCENARIOS.map((sc) => {
      const e = sc.evidence[0];
      const r = ratings[sc.id];
      return [
        sc.id,
        sc.scenarioCode,
        csvCell(sc.title),
        csvCell(sc.userPersona),
        sc.type,
        e ? e.sectionId : "N/A",
        e ? e.paragraphId : "N/A",
        e && e.sentenceIds.length > 0 ? e.sentenceIds.join(";") : "N/A",
        e ? e.page : "N/A",
        csvCell(sc.questionId),
        csvCell(sc.question),
        csvCell(sc.goldAnswer),
        r ?? "",
        r == null ? "" : `${Math.round((r / 2) * 100)}%`,
      ];
    });
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "evaluasi_skenario_terstruktur_member_d.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(selectedScenario.goldAnswer);
      setCopyStatus("Tersalin");
    } catch {
      setCopyStatus("Gagal menyalin");
    }
    window.setTimeout(() => setCopyStatus(""), 1800);
  };

  const score = ratings[selectedScenario.id];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-5 px-3 pt-2 pb-10 sm:px-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Evaluasi manusia · {total} skenario</p>
            <h1 className="font-editorial mt-1 text-[30px] leading-tight font-normal text-slate-900">
              Evaluasi & Akurasi Jawaban AI
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Nilai disimpan selama halaman aplikasi terbuka. Ekspor CSV sebelum memuat ulang atau menutup tab.
            </p>
          </div>
          <button type="button" onClick={handleExportCSV} className="btn-primary h-10 rounded-xl">
            <Download className="size-4" /> Export Evaluasi CSV
          </button>
        </div>

        {/* Architectural Summary Grid (Hero Gauge + Unified 2x2 Divider Matrix) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="frost-night relative flex animate-rise flex-col justify-between overflow-hidden rounded-2xl p-6 text-white lg:col-span-4">
            <div>
              <p className="text-xs font-semibold text-sky-200">Ketepatan jawaban</p>
              <p className="mt-0.5 text-[11px] text-white/60">Rata-rata skor manusia dibagi skor maksimal</p>
            </div>
            <ArcGauge pct={faithfulnessPct} />
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-5xl font-semibold tracking-tight tabular-nums">{validated ? `${Math.round(animatedPct)}%` : "—"}</p>
                <p className="mt-1 text-xs text-white/70">
                  {validated ? `Skor rata-rata ${animatedAvg.toFixed(2)} / 2.0` : "Belum ada penilaian"}
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/85 ring-1 ring-white/15">
                {total} skenario
              </span>
            </div>
          </div>

          <div className="frost grid grid-cols-1 divide-y divide-[var(--edge)] overflow-hidden rounded-2xl sm:grid-cols-2 sm:divide-x lg:col-span-8">
            <BentoCard delay={35} title="Sebaran skor" hint="Berapa soal mendapat skor 2, 1, atau 0">
              <div className="mt-3 flex items-end gap-3">
                {dist.map(({ v, n }) => (
                  <div key={v} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">{n}</span>
                    <div className="frost-inset relative h-14 w-full overflow-hidden rounded-xl">
                      <div
                        className={cn(
                          "absolute inset-0 origin-bottom rounded-xl transition-transform duration-[var(--dur-slow)] ease-out",
                          v === 2 ? "bg-emerald-600" : v === 1 ? "bg-amber-500" : "bg-rose-500",
                        )}
                        style={{ transform: `scaleY(${n / (validated || 1)})` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500">Skor {v}</span>
                  </div>
                ))}
              </div>
            </BentoCard>

            <BentoCard
              delay={70}
              title="Penolakan saat tidak tahu"
              hint="Soal di luar panduan wajib dijawab NOT_FOUND"
            >
              <div className="mt-4 flex items-center gap-4">
                <span className="grid size-12 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
                  <ShieldCheck className="size-5.5" />
                </span>
                <div>
                  <p className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                    {guardrailRated.length ? `${guardrailPassed}/${guardrailRated.length}` : "—"}
                  </p>
                  <p className="text-xs text-slate-500">lolos dari soal yang dinilai (skor 2)</p>
                </div>
              </div>
            </BentoCard>

            <BentoCard delay={105} title="Cakupan soal" hint="Komposisi skenario berdasarkan jenis">
              <div className="frost-inset mt-3 flex h-2.5 overflow-hidden rounded-full">
                <div className="h-full origin-left animate-reveal-x bg-blue-600" style={{ width: `${(answerable.length / total) * 100}%` }} />
                <div className="h-full origin-left animate-reveal-x bg-amber-500" style={{ width: `${(guardrail.length / total) * 100}%` }} />
              </div>
              <div className="mt-2 flex gap-4 text-[11px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-blue-600" /> Ada di panduan ({answerable.length})
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-amber-500" /> Guardrail ({guardrail.length})
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {typeMix.map(([t, n]) => (
                  <span key={t} className="rounded-lg border border-[var(--edge)] bg-[var(--inset-bg)] px-2 py-0.5 text-[11px] text-slate-600">
                    {t} <span className="font-mono font-semibold text-slate-900">{n}</span>
                  </span>
                ))}
              </div>
            </BentoCard>

            <BentoCard delay={140} title="Sudah divalidasi" hint="Formulir evaluasi yang sudah disimpan">
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {validated}
                <span className="text-base font-medium text-slate-400">/{total}</span>
              </p>
              <div className="frost-inset mt-3 h-2 overflow-hidden rounded-full">
                <div
                  className="h-full w-full origin-left rounded-full bg-blue-600 transition-transform duration-[var(--dur-slow)] ease-out"
                  style={{ transform: `scaleX(${validated / total})` }}
                />
              </div>
            </BentoCard>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            ariaLabel="Filter skenario"
            value={activeFilter}
            onChange={setActiveFilter}
            options={[
              { value: "all", label: `Semua Soal (${total})` },
              { value: "answerable", label: `Ada di Panduan (${answerable.length})` },
              { value: "unanswerable", label: `Unanswerable (${guardrail.length})` },
            ]}
          />
          <div className="relative w-72 max-w-full">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari soal, topik, atau kata kunci…"
              aria-label="Cari skenario"
              className="field py-2 pl-8 text-xs"
            />
          </div>
        </div>

        {/* Split view */}
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
          {/* Scenario list */}
          <div className="frost max-h-72 space-y-1 overflow-y-auto rounded-3xl p-2 xl:sticky xl:top-0 xl:col-span-4 xl:max-h-[calc(100dvh-180px)]">
            {filteredScenarios.length === 0 && (
              <p className="px-3 py-8 text-center text-xs text-slate-400">Tidak ada skenario yang cocok.</p>
            )}
            {filteredScenarios.map((sc) => {
              const isSelected = sc.id === selectedScenario.id;
              const s = ratings[sc.id];
              const e = sc.evidence[0];
              return (
                <button
                  key={sc.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectScenario(sc)}
                  className={cn(
                    "relative flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-[background-color,border-color] duration-[var(--dur-quick)] ease-standard",
                    isSelected
                      ? "border-[var(--edge-strong)] bg-[var(--inset-bg)]"
                      : "border-transparent hover:bg-[var(--inset-bg)]/60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl font-mono text-[11px] font-bold",
                      sc.answerable ? "bg-sky-100 text-blue-700" : "bg-amber-100 text-amber-700",
                    )}
                  >
                    {sc.scenarioCode.replace("SCN-", "")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        {e ? `§${e.sectionId} · ${e.paragraphId}` : "NOT_FOUND"}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 text-[10px] font-semibold",
                          sc.answerable ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800",
                        )}
                      >
                        {sc.answerable ? "Ada di panduan" : "Guardrail"}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs font-semibold text-slate-800" title={sc.title}>
                      {sc.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span
                      className={cn(
                        "block text-xs font-bold tabular-nums",
                        SCORE_LABEL[s]?.tone ?? "text-slate-500",
                      )}
                    >
                      {s == null ? "—" : `${s}/2`}
                    </span>
                    <span className="text-[10px] text-slate-400 capitalize">{sc.type}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Detail (content swaps in place — no remount, no fade) */}
          <div hidden={!filteredScenarios.length} className="frost @container space-y-5 rounded-3xl p-3 sm:p-6 xl:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-900/5 pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-blue-700">#{selectedScenario.scenarioCode}</span>
                  <span className="rounded-full bg-blue-600/10 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                    {selectedScenario.type}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium",
                      selectedScenario.answerable ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800",
                    )}
                  >
                    {selectedScenario.answerable ? "Ground truth tersedia" : "Unanswerable (uji halusinasi)"}
                  </span>
                </div>
                <h2 className="mt-1.5 text-lg leading-snug font-semibold text-slate-900">{selectedScenario.title}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <UserRound className="size-3.5" /> {selectedScenario.userPersona}
                </p>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-slate-400">Status akurasi</span>
                <p className={cn("text-base font-semibold", SCORE_LABEL[score]?.tone)}>{SCORE_LABEL[score]?.text ?? "Belum dinilai"}</p>
              </div>
            </div>

            {/* Document segmentation */}
            <section className="frost-inset space-y-3 rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Pemisahan dokumen target</p>
                <span className="text-[11px] text-slate-400">Buku Panduan S1 TI 2024</span>
              </div>
              {ev ? (
                <>
                  <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
                    <Coord label="Bab" value={`§${ev.sectionId}`} sub={ev.sectionTitle} />
                    <Coord label="Paragraf" value={ev.paragraphId} />
                    <Coord label="Kalimat" value={ev.sentenceIds.length > 0 ? ev.sentenceIds.join(", ") : "—"} />
                    <Coord label="Halaman" value={ev.page} />
                  </div>
                  <blockquote className="flex gap-2.5 rounded-xl bg-surface/70 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-900/5">
                    <BookMarked className="mt-0.5 size-3.5 shrink-0 text-blue-500" />
                    <span>
                      <span className="mr-1.5 rounded bg-blue-600/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                        {ev.sentenceIds[0] ?? "S1"}
                      </span>
                      <span className="italic">{ev.excerptId}</span>
                    </span>
                  </blockquote>
                </>
              ) : (
                <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800 ring-1 ring-amber-200">
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    Dokumen tidak memuat informasi ini. Chatbot wajib menjawab <b className="font-mono">NOT_FOUND</b> dan
                    tidak mengarang informasi.
                  </span>
                </p>
              )}
            </section>

            {/* Question & gold answer */}
            <div className="grid gap-3 @md:grid-cols-2">
              <div className="frost-inset rounded-2xl p-3.5">
                <span className="text-[11px] font-medium text-slate-500">Pertanyaan (Bahasa Indonesia)</span>
                <p className="mt-1 text-xs leading-relaxed font-medium text-slate-800">{selectedScenario.questionId}</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 italic">EN: {selectedScenario.question}</p>
              </div>
              <div className="frost-inset rounded-2xl p-3.5">
                <span className="text-[11px] font-medium text-slate-500">Kunci jawaban resmi (gold answer)</span>
                <p className="mt-1 text-xs leading-relaxed text-emerald-700">{selectedScenario.goldAnswer}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">Kriteria: angka dan nomor SK wajib sesuai dokumen resmi.</p>
              </div>
            </div>

            {/* Questionnaire — keyed so each scenario keeps its own form state */}
            <div className="ice-questionnaire rounded-2xl border border-[var(--edge)] bg-[var(--inset-bg)] p-1 @md:p-4">
              <Questionnaire
                key={selectedScenario.id}
                title={`Form Evaluasi Manusia — [${selectedScenario.scenarioCode}]`}
                questions={questionnaireQuestions}
                value={questionnaireAnswers[selectedScenario.id]}
                onValueChange={(val) => setQuestionnaireAnswers((prev) => ({ ...prev, [selectedScenario.id]: val }))}
                submitted={score != null}
                submitLabel="Simpan Evaluasi Soal Ini"
                onSubmit={handleQuestionnaireSubmit}
              />
            </div>

            {/* Evidence search */}
            <section className="space-y-3 border-t border-slate-900/5 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Pencarian bukti di buku panduan</p>
                  <p className="text-[11px] text-slate-500">Cari langsung per paragraf, kata kunci, atau kalimat.</p>
                </div>
                <Segmented
                  size="sm"
                  ariaLabel="Granularitas pencarian bukti"
                  value={granularity}
                  onChange={setGranularity}
                  options={[
                    { value: "paragraph", label: "Paragraf", icon: <FileText /> },
                    { value: "word", label: "Kata Kunci", icon: <WholeWord /> },
                    { value: "sentence", label: "Kalimat", icon: <TextQuote /> },
                  ]}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative min-w-36 flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={evidenceQuery}
                    onChange={(e) => setQuery({ id: selectedScenario.id, text: e.target.value })}
                    aria-label="Kata pencarian bukti"
                    placeholder={
                      granularity === "paragraph"
                        ? "Cari paragraf regulasi…"
                        : granularity === "word"
                          ? "Kata kunci unik, nomor SK, atau angka…"
                          : "Cari kalimat spesifik…"
                    }
                    className="field py-2 pl-8 text-xs"
                  />
                </div>
                {selectedScenario.suggestedKeywords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuery(undefined)}
                    className="btn-ghost h-9 rounded-xl"
                  >
                    Kueri skenario ini
                  </button>
                )}
              </div>
              {wordFrequencies.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400">Frekuensi kata:</span>
                  {wordFrequencies.map((wf) => (
                    <span key={wf.word} className="rounded-lg bg-surface/70 px-2 py-0.5 text-slate-700 ring-1 ring-slate-900/5">
                      {wf.word} <span className="font-mono text-slate-400">{wf.total_occurrences}x</span>
                    </span>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 gap-2 @md:grid-cols-2">
                {evidenceHits.length === 0 ? (
                  <p className="col-span-full rounded-2xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-400">
                    {index === null
                      ? "Indeks bukti gagal dimuat. Ekspor penilaian sebelum memuat ulang halaman."
                      : !index
                        ? "Memuat indeks bukti…"
                        : evidenceQuery.trim() ? "Bukti tidak ditemukan." : "Ketik kata kunci untuk mencari bukti."}
                  </p>
                ) : (
                  evidenceHits.map((h, i) => (
                    <div key={`${h.section_id}-${h.paragraph_id}-${h.sentence_id ?? i}`} className="frost-inset space-y-1.5 rounded-2xl p-3">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="font-semibold text-blue-700">
                          §{h.section_id} · {h.paragraph_id}
                          {h.sentence_id && ` · ${h.sentence_id}`} · Hal. {h.page_start}
                        </span>
                        <span className="text-slate-400">skor {h.score}</span>
                      </div>
                      <p className="line-clamp-4 text-xs leading-relaxed text-slate-700">{h.text}</p>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/5 pt-4 text-xs">
              <div className="flex flex-wrap items-center gap-3 @md:gap-6">
                <Fact label="Skor model" value={score == null ? "—" : `${score} / 2`} />
                <Fact label="Tipe bukti" value={selectedScenario.preferredSearchMode} />
                <Fact
                  label="Status evaluasi"
                  value={score != null ? "Tervalidasi" : "Belum dinilai"}
                  tone={score != null ? "text-emerald-600" : "text-slate-500"}
                  icon={score != null ? <ClipboardCheck className="size-3.5" /> : undefined}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={copyReference} className="btn-ghost h-9 rounded-xl px-3">
                  {copyStatus === "Tersalin" ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
                  {copyStatus || "Salin Referensi"}
                </button>
                <button type="button" onClick={handleExportCSV} className="btn-primary h-9 rounded-xl px-4 text-xs">
                  <Download className="size-3.5" /> Export Semua CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function BentoCard({
  title,
  hint,
  className,
  delay,
  children,
}: {
  title: string;
  hint: string;
  className?: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("animate-rise p-5", className)} style={{ animationDelay: `${delay}ms` }}>
      <p className="text-xs font-semibold text-slate-800">{title}</p>
      <p className="text-[11px] text-slate-400">{hint}</p>
      {children}
    </div>
  );
}

function ArcGauge({ pct }: { pct: number }) {
  const r = 80;
  const len = Math.PI * r;
  return (
    <svg viewBox="0 0 200 110" className="mx-auto my-2 w-full max-w-[260px]" aria-hidden>
      <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgb(255 255 255 / .12)" strokeWidth="13" strokeLinecap="round" />
      <path
        d="M20 100 A80 80 0 0 1 180 100"
        fill="none"
        stroke="var(--chart-1)"
        strokeWidth="13"
        strokeLinecap="round"
        opacity={pct > 0 ? 1 : 0}
        strokeDasharray={len}
        strokeDashoffset={len * (1 - pct / 100)}
        style={{ transition: "stroke-dashoffset 400ms var(--ease-out)" }}
      />
    </svg>
  );
}

function Coord({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-surface/70 px-3 py-2 ring-1 ring-slate-900/5">
      <span className="block text-[10px] font-medium text-slate-400">{label}</span>
      <span className="block truncate font-mono text-xs font-semibold text-slate-900">{value}</span>
      {sub && <span className="block truncate text-[10px] text-slate-500" title={sub}>{sub}</span>}
    </div>
  );
}

function Fact({ label, value, tone, icon }: { label: string; value: string; tone?: string; icon?: React.ReactNode }) {
  return (
    <div>
      <span className="block text-[10px] text-slate-400">{label}</span>
      <span className={cn("flex items-center gap-1 font-semibold text-slate-900 capitalize", tone)}>
        {icon}
        {value}
      </span>
    </div>
  );
}

export default EvaluationDashboardPage;
