/**
 * EvaluationDashboardPage: people score ten recorded questions by hand.
 * Every number is computed from the ratings on this page. Ratings are kept in
 * this browser and can be downloaded as CSV. Owner: Member D.
 */

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { MEMBER_D_SCENARIOS, type MemberDScenario } from "../../data/memberDScenarios";
import {
  Questionnaire,
  type QuestionnaireAnswers,
  type QuestionnaireQuestion,
} from "../../components/ui/questionnaire";
import type { SearchGranularity } from "../../api/documentIndex";
import { Segmented } from "@/components/ui/segmented";
import { QTYPE_LABEL } from "@/data/week4";
import { cn } from "@/lib/utils";

type Filter = "all" | "answerable" | "unanswerable";

const SCORE_LABEL = ["Salah", "Sebagian benar", "Benar"];
const SCORE_MARK = ["salah", "kurang", "benar"];

const titleOf = (s: MemberDScenario) => s.title.replace(/^Guardrail Unanswerable: | \(Data Sintetis vs Real\)$/g, "");

const csvCell = (s: string) => `"${s.replace(/"/g, '""')}"`;

const STORE = "penilaian";
interface Saved { ratings: Record<string, number>; answers: Record<string, QuestionnaireAnswers> }

function restore(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Saved | null;
    if (saved?.ratings && saved.answers && Object.values(saved.ratings).every((v) => [0, 1, 2].includes(v))) return saved;
  } catch { /* unreadable or blocked storage: start empty */ }
  return { ratings: {}, answers: {} };
}

export function EvaluationDashboardPage() {
  const [saved] = useState(restore);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("dev_d_01");
  const [activeFilter, setActiveFilter] = useState<Filter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [ratings, setRatings] = useState(saved.ratings);
  const [questionnaireAnswers, setQuestionnaireAnswers] = useState(saved.answers);
  const [kept, setKept] = useState(true);
  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify({ ratings, answers: questionnaireAnswers } satisfies Saved));
      setKept(true);
    } catch {
      setKept(false);
    }
  }, [ratings, questionnaireAnswers]);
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
  const answerable = MEMBER_D_SCENARIOS.filter((s) => s.answerable);
  const guardrail = MEMBER_D_SCENARIOS.filter((s) => !s.answerable);
  const validated = scores.length;
  const questionnaireQuestions: QuestionnaireQuestion[] = useMemo(
    () => [
      {
        id: "accuracy_score",
        type: "single",
        title: "Seberapa tepat jawaban model?",
        description: "Cocokkan dengan jawaban yang seharusnya di atas.",
        options: [
          {
            id: "2",
            label: "Benar dan lengkap",
            description: "Semua angka, nomor SK, dan batasnya sama dengan buku panduan.",
          },
          {
            id: "1",
            label: "Sebagian benar",
            description: "Intinya benar, tetapi ada syarat atau nomor SK yang terlewat.",
          },
          {
            id: "0",
            label: "Salah",
            description: "Isinya keliru, mengarang, atau tetap menjawab padahal tidak ada di buku.",
          },
        ],
        required: true,
      },
      {
        id: "compliance_checklist",
        type: "multi",
        title: "Apa saja yang sudah dicek?",
        description: "Boleh lebih dari satu.",
        allowOther: true,
        placeholder: "Hal lain yang dicek…",
        options: [
          { id: "par_verified", label: "Paragraf yang dirujuk tepat" },
          { id: "sent_verified", label: "Kalimat yang dirujuk memuat jawabannya" },
          { id: "page_matched", label: "Nomor halaman sama dengan buku aslinya" },
          { id: "guardrail_ok", label: "Tidak ada informasi yang dikarang" },
        ],
      },
      {
        id: "evaluator_feedback",
        type: "text",
        title: "Catatan",
        placeholder: "Tulis hal yang perlu diingat tentang jawaban ini…",
      },
    ],
    [],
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

  const place = ev && `${ev.sectionTitle}, halaman\u00a0${ev.page.replace(/^\D+/, "")}`;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-16 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="font-editorial text-[clamp(1.9rem,3vw,2.5rem)] leading-tight font-normal text-slate-900">Nilai jawabannya sendiri</h1>
            <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-slate-500">
              Sepuluh soal untuk dinilai orang, bukan komputer. {kept ? "Nilainya tersimpan di browser ini." : "Browser ini tidak bisa menyimpan nilai, jadi unduh dulu hasilnya."}
            </p>
          </div>
          <button type="button" onClick={handleExportCSV} className="btn-primary h-11 rounded-xl px-5">Unduh hasil (CSV)</button>
        </div>

        <div className="results-field mt-10 border-y border-[var(--edge)] py-6">
          <div className="flex flex-wrap items-end gap-x-14 gap-y-6">
            <p className="font-editorial text-[1.5rem] leading-tight text-slate-900">
              {validated ? (
                <>
                  <span className="block text-[4.5rem] leading-none tracking-[-0.04em]">{faithfulnessPct}%</span>
                  tepat, dari {validated} soal yang dinilai
                </>
              ) : "Belum ada penilaian"}
            </p>
            <div>
              <div className="flex flex-wrap gap-1.5">
                {MEMBER_D_SCENARIOS.map((sc) => {
                  const r = ratings[sc.id];
                  return (
                    <button key={sc.id} type="button" data-mark={SCORE_MARK[r]} title={sc.title}
                      aria-label={`${sc.title}: ${SCORE_LABEL[r] ?? "belum dinilai"}`}
                      aria-current={sc.id === selectedScenario.id || undefined}
                      onClick={() => { setActiveFilter("all"); setSearchQuery(""); selectScenario(sc); }}
                      className="sheet-cell score-cell" />
                  );
                })}
              </div>
              <p className="mt-2 text-[14px] text-slate-500">{validated} dari {total} sudah dinilai
                {validated > 0 && (
                  <button type="button" className="version-button ml-2"
                    onClick={() => { if (window.confirm(`Hapus ${validated} nilai yang sudah diisi?`)) { setRatings({}); setQuestionnaireAnswers({}); } }}>
                    Hapus semua nilai
                  </button>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
          <div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari soal…" aria-label="Cari soal yang dinilai" className="field h-11 pr-3 pl-10 text-[15px]" />
            </div>
            <div className="mt-1 -ml-2.5 flex flex-wrap text-[14px]" role="group" aria-label="Saring soal">
              {([["all", "Semua", total], ["answerable", "Ada di buku", answerable.length], ["unanswerable", "Tidak ada di buku", guardrail.length]] as const).map(([value, label, n]) => (
                <button key={value} type="button" aria-pressed={activeFilter === value} onClick={() => setActiveFilter(value)} className="version-button">
                  {label} ({n})
                </button>
              ))}
            </div>
            <ul className="mt-2 max-h-80 overflow-y-auto border-t border-[var(--edge)] lg:max-h-none">
              {filteredScenarios.length === 0 && <li className="py-8 text-[15px] text-slate-500">Tidak ada soal yang cocok.</li>}
              {filteredScenarios.map((sc) => {
                const isSelected = sc.id === selectedScenario.id;
                return (
                  <li key={sc.id} className="border-b border-[var(--edge)]">
                    <button type="button" aria-pressed={isSelected} onClick={() => selectScenario(sc)}
                      className={cn("block min-h-14 w-full py-3 text-left text-[15px] leading-snug transition-colors duration-[var(--dur-quick)]",
                        isSelected ? "font-semibold text-slate-900" : "text-slate-600 hover:text-slate-900")}>
                      {titleOf(sc)}
                      <span className="mt-0.5 block text-[14px] font-normal text-slate-500">{SCORE_LABEL[ratings[sc.id]] ?? "Belum dinilai"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div hidden={!filteredScenarios.length} className="@container min-w-0">
            <p className="text-[14px] text-slate-500">{QTYPE_LABEL[selectedScenario.type] ?? selectedScenario.type}</p>
            <h2 className="mt-1 text-[15px] font-semibold text-slate-900">{titleOf(selectedScenario)}</h2>
            <p className="font-editorial mt-4 max-w-[36ch] text-[clamp(1.4rem,2.2vw,1.9rem)] leading-[1.25] text-balance text-slate-900">{selectedScenario.questionId}</p>
            <p lang="en" className="mt-2 max-w-[60ch] text-[15px] text-slate-500">{selectedScenario.question}</p>

            <dl className="mt-7 grid gap-6 text-[15px] leading-relaxed text-slate-700 @xl:grid-cols-2">
              <div>
                <dt className="text-[14px] text-slate-500">Jawaban yang seharusnya</dt>
                <dd className="mt-1">
                  {selectedScenario.answerable ? selectedScenario.goldAnswer : "Model mengakui bahwa hal ini tidak dibahas di buku panduan."}
                  <button type="button" onClick={copyReference} className="mt-1 block min-h-11 text-[14px] text-slate-500 underline decoration-[var(--edge-strong)] underline-offset-4 hover:text-slate-900">
                    {copyStatus || "Salin jawaban"}
                  </button>
                </dd>
              </div>
              {ev && (
                <div>
                  <dt className="text-[14px] text-slate-500">Tertulis di buku</dt>
                  <dd className="mt-1">
                    <mark className="book-mark">{ev.excerptId}</mark>
                    <p className="mt-2 text-[14px] text-slate-500">{place}</p>
                  </dd>
                </div>
              )}
            </dl>

            <div className="ice-questionnaire mt-8 border-t border-[var(--edge)] pt-6">
              <Questionnaire
                key={selectedScenario.id}
                title="Penilaianmu"
                questions={questionnaireQuestions}
                value={questionnaireAnswers[selectedScenario.id]}
                onValueChange={(val) => setQuestionnaireAnswers((prev) => ({ ...prev, [selectedScenario.id]: val }))}
                submitted={score != null}
                submitLabel="Simpan nilai"
                onSubmit={handleQuestionnaireSubmit}
              />
            </div>

            <details className="mt-8 border-y border-[var(--edge)]">
              <summary className="flex min-h-14 cursor-pointer items-center text-[15px] font-semibold text-slate-900">Cari sendiri di buku panduan</summary>
              <div className="pb-6">
                <div className="flex flex-wrap items-center gap-3">
                  <input type="text" value={evidenceQuery} onChange={(e) => setQuery({ id: selectedScenario.id, text: e.target.value })}
                    aria-label="Kata yang dicari di buku" placeholder="Kata, angka, atau nomor SK…" className="field h-11 min-w-48 flex-1 px-3.5 text-[15px]" />
                  <Segmented size="md" ariaLabel="Cari per" value={granularity} onChange={setGranularity}
                    options={[{ value: "paragraph", label: "Paragraf" }, { value: "sentence", label: "Kalimat" }, { value: "word", label: "Kata" }]} />
                </div>
                {wordFrequencies.length > 0 && (
                  <p className="mt-3 text-[14px] text-slate-500">
                    {wordFrequencies.map((wf) => `“${wf.word}” muncul ${wf.total_occurrences} kali`).join(", ")}
                  </p>
                )}
                {evidenceHits.length === 0 ? (
                  <p className="mt-4 text-[15px] text-slate-500">
                    {index === null
                      ? "Isi buku gagal dimuat. Unduh dulu nilainya, lalu muat ulang halaman."
                      : !index ? "Memuat isi buku…"
                        : evidenceQuery.trim() ? "Tidak ditemukan. Coba kata lain." : "Ketik kata yang ingin dicari."}
                  </p>
                ) : (
                  <ul className="mt-4 border-t border-[var(--edge)]">
                    {evidenceHits.map((h, i) => (
                      <li key={`${h.section_id}-${h.paragraph_id}-${h.sentence_id ?? i}`} className="border-b border-[var(--edge)] py-4 text-[15px] leading-relaxed text-slate-700">
                        <p className="line-clamp-4">{h.text}</p>
                        <p className="mt-1 text-[14px] text-slate-500">Pasal {h.section_id}, halaman {h.page_start}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}

export default EvaluationDashboardPage;
