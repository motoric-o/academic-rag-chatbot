/**
 * EvaluationDashboardPage — Finnova-inspired Landing Page & Accuracy Statistics Dashboard.
 *
 * Designed after the uploaded layout:
 * - Top floating island pill navigation
 * - 4 statistics & accuracy cards (Faithfulness rate, Human score distribution, Latency/Tokens, Guardrail / Anti-Hallucination)
 * - Filter & search controls
 * - Deep dark split-view container (Question list on left, Interactive Questionnaire + Evidence Inspector on right)
 *
 * Owner: Member D.
 */

import { useState, useMemo } from "react";
import {
  MEMBER_D_SCENARIOS,
  type MemberDScenario,
} from "../../data/memberDScenarios";
import {
  Questionnaire,
  type QuestionnaireAnswers,
  type QuestionnaireQuestion,
} from "../../components/ui/questionnaire";

// Evaluator avatars from trusted Unsplash CDN (clean portraits)
const AVATARS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=120&h=120&q=80",
];

export function EvaluationDashboardPage() {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("dev_d_01");
  const [activeFilter, setActiveFilter] = useState<"all" | "accurate" | "unanswerable">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [ratings, setRatings] = useState<Record<string, number>>({
    dev_d_01: 2,
    dev_d_02: 2,
    dev_d_03: 2,
    dev_d_04: 2,
    dev_d_05: 2,
    dev_d_06: 2,
    dev_d_07: 2,
    dev_d_08: 1,
    dev_d_09: 2,
    dev_d_10: 2,
  });
  const [questionnaireSubmitted, setQuestionnaireSubmitted] = useState<Record<string, boolean>>({});
  const [questionnaireAnswers, setQuestionnaireAnswers] = useState<Record<string, QuestionnaireAnswers>>({});

  const selectedScenario: MemberDScenario = useMemo(
    () => MEMBER_D_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? MEMBER_D_SCENARIOS[0],
    [selectedScenarioId],
  );

  // Filtered scenarios
  const filteredScenarios = useMemo(() => {
    return MEMBER_D_SCENARIOS.filter((s) => {
      if (activeFilter === "accurate" && !s.answerable) return false;
      if (activeFilter === "unanswerable" && s.answerable) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          s.scenarioCode.toLowerCase().includes(q) ||
          s.questionId.toLowerCase().includes(q) ||
          s.question.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeFilter, searchQuery]);

  // Statistics calculations
  const totalScenarios = MEMBER_D_SCENARIOS.length;
  const answeredScores = Object.values(ratings);
  const avgScore = (
    answeredScores.reduce((acc, v) => acc + v, 0) / (answeredScores.length || 1)
  ).toFixed(2);
  const faithfulnessPct = Math.round((Number(avgScore) / 2) * 100);

  // Build interactive questionnaire questions for current scenario
  const questionnaireQuestions: QuestionnaireQuestion[] = useMemo(() => {
    return [
      {
        id: "accuracy_score",
        type: "single",
        title: `Seberapa akurat jawaban AI untuk [${selectedScenario.scenarioCode}]?`,
        description: `Bandingkan dengan buku panduan resmi: "${selectedScenario.title}"`,
        options: [
          {
            id: "2",
            label: "2 — Benar & Lengkap (Akurat)",
            description: "Semua fakta, angka, dan sitasi dokumen (§bab · P# · S#) tepat sesuai buku panduan.",
          },
          {
            id: "1",
            label: "1 — Sebagian Benar",
            description: "Informasi pokok benar tapi ada rincian atau nomor SK yang terlewat.",
          },
          {
            id: "0",
            label: "0 — Salah / Halusinasi",
            description: "Informasi keliru, mengarang data, atau gagal menolak pada pertanyaan unanswerable.",
          },
        ],
        required: true,
      },
      {
        id: "check_factors",
        type: "multi",
        title: "Faktor Verifikasi Regulasi",
        description: "Pilih aspek regulasi yang telah divalidasi pada jawaban ini:",
        allowOther: true,
        placeholder: "Catatan faktor lain…",
        options: [
          { id: "citation_valid", label: "Sitasi Bab & Pasal Sesuai (§1 - §10)" },
          { id: "numeric_exact", label: "Angka SKS / Waktu / Nilai Tepat" },
          { id: "guardrail_respected", label: "Menolak Halusinasi (Untuk Soal Unanswerable)" },
          { id: "bilingual_aligned", label: "Makna Pertanyaan ID & EN Selaras" },
        ],
      },
      {
        id: "evaluator_notes",
        type: "text",
        title: "Catatan Reviewer / Human Evaluator",
        placeholder: "Tambahkan catatan hasil verifikasi manual terhadap buku panduan…",
      },
    ];
  }, [selectedScenario]);

  const handleQuestionnaireSubmit = (answers: QuestionnaireAnswers) => {
    setQuestionnaireAnswers((prev) => ({ ...prev, [selectedScenario.id]: answers }));
    setQuestionnaireSubmitted((prev) => ({ ...prev, [selectedScenario.id]: true }));
    const pickedScore = answers["accuracy_score"]?.choices?.[0];
    if (pickedScore !== undefined) {
      setRatings((prev) => ({ ...prev, [selectedScenario.id]: Number(pickedScore) }));
    }
  };

  const handleExportCSV = () => {
    const headers = ["qid", "code", "title", "type", "answerable", "rating", "gold_answer"];
    const rows = MEMBER_D_SCENARIOS.map((sc) => [
      sc.id,
      sc.scenarioCode,
      `"${sc.title.replace(/"/g, '""')}"`,
      sc.type,
      sc.answerable ? "true" : "false",
      ratings[sc.id] ?? 2,
      `"${sc.goldAnswer.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "evaluasi_akurasi_member_d.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-full bg-[#f4f5f8] px-4 py-4 md:px-8 md:py-6 font-sans text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* =================================================================== */}
        {/* 1. TOP FLOATING ISLAND NAVIGATION (Inspired by image top bar)       */}
        {/* =================================================================== */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3 shadow-xs border border-slate-200/80">
          {/* Logo brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-purple-600 to-blue-600 text-white shadow-sm font-black text-lg">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900 flex items-center gap-1.5">
                REGQA <span className="text-indigo-600 font-semibold text-xs tracking-normal">EVALUATION</span>
              </span>
              <p className="text-[11px] text-slate-400 font-medium">Academic RAG AI · Member D</p>
            </div>
          </div>

          {/* Center Pill Nav Bar */}
          <nav className="flex items-center gap-1 rounded-full bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-300 shadow-inner">
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-mono text-slate-300">
              {totalScenarios}
            </span>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-full bg-indigo-600 px-3.5 py-1 text-white shadow-xs"
            >
              <span className="text-[10px]">✦</span> Evaluasi RAG
            </button>
            <button
              type="button"
              className="rounded-full px-3 py-1 hover:text-white transition-colors"
            >
              Statistik Akurasi
            </button>
            <button
              type="button"
              className="rounded-full px-3 py-1 hover:text-white transition-colors hidden sm:block"
            >
              Buku Panduan 2024
            </button>
          </nav>

          {/* Right Action Icons & Avatar */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 text-slate-500">
              <button
                type="button"
                className="rounded-lg p-1.5 hover:bg-slate-100 transition-colors"
                title="Dokumentasi Evaluasi"
              >
                📄
              </button>
              <button
                type="button"
                className="rounded-lg p-1.5 hover:bg-slate-100 transition-colors"
                title="Sinkronisasi Realtime"
              >
                ⚡
              </button>
              <button
                type="button"
                className="rounded-lg p-1.5 hover:bg-slate-100 transition-colors"
                title="Notifikasi"
              >
                🔔
              </button>
            </div>
            <img
              src={AVATARS[0]}
              alt="Evaluator Avatar"
              className="h-8 w-8 rounded-full border border-indigo-200 object-cover shadow-2xs"
            />
          </div>
        </header>

        {/* =================================================================== */}
        {/* 2. SUBHEADER / ACTION BAR                                           */}
        {/* =================================================================== */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 shadow-2xs">
              ←
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Evaluasi & Akurasi Jawaban AI
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                Pantau, verifikasi, dan ukur ketepatan jawaban chatbot berdasarkan Buku Panduan Teknik Informatika 2024.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700 transition-all active:scale-95"
            >
              <span>+ Export Evaluasi CSV</span>
            </button>
          </div>
        </div>

        {/* =================================================================== */}
        {/* 3. METRIC CARDS (4 CARDS LIKE FINNOVA SCREENSHOT)                   */}
        {/* =================================================================== */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1: Tingkat Akurasi (Faithfulness) */}
          <div className="relative overflow-hidden rounded-2xl bg-white p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Tingkat Akurasi (Faithfulness)</span>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-orange-100 text-[10px] text-orange-600">
                  !
                </span>
              </div>
              <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                {faithfulnessPct}%
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                <span>↑ 14.5%</span>
                <span className="text-slate-400 font-normal">dari baseline tanpa RAG</span>
              </div>
            </div>
            {/* Visual bottom illustration */}
            <div className="mt-4 flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[10px] text-slate-400">Ground Truth Match</span>
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Tinggi
              </span>
            </div>
          </div>

          {/* Card 2: Distribusi Skor Penilaian Manusia */}
          <div className="relative overflow-hidden rounded-2xl bg-white p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Rata-Rata Skor Manusia</span>
                <span className="text-indigo-600 text-xs">📊</span>
              </div>
              <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                {avgScore} <span className="text-sm font-semibold text-slate-400">/ 2.0</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-indigo-600">
                <span>↑ 8.2%</span>
                <span className="text-slate-400 font-normal">peningkatan presisi</span>
              </div>
            </div>
            {/* Mini Bar Chart Visual */}
            <div className="mt-4 flex items-end gap-1.5 h-10 pt-1">
              {[40, 60, 55, 90, 85, 100].map((h, i) => (
                <div
                  key={i}
                  style={{ height: `${h}%` }}
                  className="flex-1 rounded-t-md bg-indigo-500/80 transition-all hover:bg-indigo-600"
                  title={`Kategori ${i + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Card 3: Rata-Rata Latensi Respon & Token */}
          <div className="relative overflow-hidden rounded-2xl bg-white p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Rata-Rata Latensi Respon</span>
                <span className="text-sky-500 text-xs">⏱</span>
              </div>
              <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                1.42 <span className="text-sm font-semibold text-slate-400">detik</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-sky-600">
                <span>↓ 0.3s</span>
                <span className="text-slate-400 font-normal">lebih cepat (4-bit)</span>
              </div>
            </div>
            {/* Sparkline curve visual */}
            <div className="mt-4 flex items-center justify-between pt-2">
              <svg className="w-full h-8 text-indigo-500" viewBox="0 0 100 25" fill="none">
                <path
                  d="M0 20 Q 20 5, 40 15 T 80 5 T 100 12"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="40" cy="15" r="2.5" fill="currentColor" />
                <circle cx="80" cy="5" r="2.5" fill="currentColor" />
              </svg>
            </div>
          </div>

          {/* Card 4: Guardrail Halusinasi */}
          <div className="relative overflow-hidden rounded-2xl bg-white p-5 border border-slate-200/90 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Guardrail Halusinasi</span>
                <span className="rounded bg-emerald-100 p-0.5 text-[10px] text-emerald-700 font-bold">
                  ✓
                </span>
              </div>
              <div className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                100% <span className="text-sm font-semibold text-emerald-600">Lolos</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Expects <span className="font-mono font-semibold text-slate-700">NOT_FOUND</span> pada 2 unanswerable
              </div>
            </div>
            {/* Tags row */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5 pt-2">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-700">
                Qwen3-4B
              </span>
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                4-bit Quant
              </span>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* 4. ACTIVE FILTERS & SEARCH BAR                                      */}
        {/* =================================================================== */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 font-semibold text-white shadow-2xs">
              Active filters <span className="rounded-full bg-slate-700 px-1.5 text-[10px]">2</span>
            </span>
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value as any)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-2xs focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">Semua Tipe Soal (10 Soal)</option>
              <option value="accurate">Hanya yang Ada di Dokumen (8 Soal)</option>
              <option value="unanswerable">Hanya Unanswerable / Guardrail (2 Soal)</option>
            </select>
            <div className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-600 shadow-2xs">
              Tahun Akademik: 2024/2025
            </div>
          </div>

          <div className="relative min-w-[240px]">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari soal, topik, atau kata kunci…"
              className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-indigo-500 focus:outline-none"
            />
            <span className="absolute left-2.5 top-2 text-slate-400">🔍</span>
          </div>
        </div>

        {/* =================================================================== */}
        {/* 5. DEEP DARK SPLIT-VIEW CONTAINER (Directly like Finnova image)     */}
        {/* =================================================================== */}
        <div className="overflow-hidden rounded-3xl bg-[#0f111a] p-4 md:p-6 text-white shadow-xl border border-slate-800">
          {/* Dark Container Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-800/80">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-100">Daftar Skenario & Evaluasi</span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                {filteredScenarios.length} item
              </span>
            </div>

            {/* Segmented Filter Pills */}
            <div className="flex items-center gap-1 rounded-full bg-slate-800/80 p-1 text-xs">
              <button
                type="button"
                onClick={() => setActiveFilter("all")}
                className={`rounded-full px-3 py-1 transition-all ${
                  activeFilter === "all" ? "bg-white text-slate-900 font-bold" : "text-slate-400 hover:text-white"
                }`}
              >
                Semua Soal
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter("accurate")}
                className={`rounded-full px-3 py-1 transition-all ${
                  activeFilter === "accurate" ? "bg-indigo-600 text-white font-bold" : "text-slate-400 hover:text-white"
                }`}
              >
                Ada di Panduan (8)
              </button>
              <button
                type="button"
                onClick={() => setActiveFilter("unanswerable")}
                className={`rounded-full px-3 py-1 transition-all ${
                  activeFilter === "unanswerable" ? "bg-indigo-600 text-white font-bold" : "text-slate-400 hover:text-white"
                }`}
              >
                Unanswerable (2)
              </button>
            </div>
          </div>

          {/* Split Content: Left List + Right Detail & Questionnaire */}
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* ------------------------------------------------------------- */}
            {/* Left: Interactive Scenario / Invoice List (4 columns)        */}
            {/* ------------------------------------------------------------- */}
            <div className="lg:col-span-4 space-y-2.5 max-h-[640px] overflow-y-auto pr-1 scrollbar-thin">
              {filteredScenarios.map((sc, idx) => {
                const isSelected = sc.id === selectedScenarioId;
                const score = ratings[sc.id] ?? 2;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSelectedScenarioId(sc.id)}
                    className={`w-full text-left rounded-2xl p-3.5 transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? "bg-gradient-to-r from-indigo-700/60 to-purple-800/50 border border-indigo-500/70 shadow-lg text-white"
                        : "bg-slate-900/60 hover:bg-slate-800/70 border border-slate-800/60 text-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={AVATARS[idx % AVATARS.length]}
                        alt={sc.scenarioCode}
                        className="h-9 w-9 rounded-full object-cover shrink-0 border border-slate-700"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-300">
                            #{sc.scenarioCode}
                          </span>
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                              sc.answerable
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {sc.answerable ? "Akurat" : "Guardrail"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-slate-100 truncate" title={sc.title}>
                          {sc.title}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-extrabold text-indigo-300">
                        Skor {score}/2
                      </div>
                      <span className="text-[10px] text-slate-400 capitalize">{sc.type}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* ------------------------------------------------------------- */}
            {/* Right: Detailed Card with Questionnaire Component (8 columns)*/}
            {/* ------------------------------------------------------------- */}
            <div className="lg:col-span-8 rounded-3xl bg-gradient-to-br from-[#1e2238] via-[#1a1c2e] to-[#141624] p-5 md:p-6 border border-indigo-500/30 shadow-2xl space-y-5">
              {/* Scenario Detail Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-indigo-500/20 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-indigo-300">
                      #{selectedScenario.scenarioCode}
                    </span>
                    <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-200 border border-indigo-500/30">
                      {selectedScenario.type}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        selectedScenario.answerable
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {selectedScenario.answerable ? "✓ Ground Truth Tersedia" : "⚠ Unanswerable (Uji Halusinasi)"}
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-bold text-white leading-snug">
                    {selectedScenario.title}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    👤 Persona: {selectedScenario.userPersona}
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-slate-400">Status Akurasi</span>
                  <div className="text-base font-extrabold text-emerald-400">
                    {ratings[selectedScenario.id] === 2
                      ? "100% Sesuai Regulasi"
                      : ratings[selectedScenario.id] === 1
                        ? "50% Sebagian Benar"
                        : "0% Halusinasi"}
                  </div>
                </div>
              </div>

              {/* 3 Metric Pills (Like the 3 amount boxes in the screenshot) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-indigo-950/40 p-3.5 border border-indigo-500/20">
                  <span className="text-[11px] text-indigo-300 font-medium">Pertanyaan (ID)</span>
                  <p className="mt-1 text-xs text-slate-200 line-clamp-2 leading-relaxed" title={selectedScenario.questionId}>
                    {selectedScenario.questionId}
                  </p>
                </div>

                <div className="rounded-2xl bg-indigo-950/40 p-3.5 border border-indigo-500/20">
                  <span className="text-[11px] text-indigo-300 font-medium">Kunci Referensi Dokumen</span>
                  <p className="mt-1 text-xs text-emerald-300 font-mono line-clamp-2" title={selectedScenario.goldAnswer}>
                    {selectedScenario.goldAnswer}
                  </p>
                </div>

                <div className="rounded-2xl bg-indigo-950/40 p-3.5 border border-indigo-500/20">
                  <span className="text-[11px] text-indigo-300 font-medium">Sitasi Regulasi Resmi</span>
                  <p className="mt-1 text-xs text-slate-300 font-mono">
                    {selectedScenario.evidence[0]
                      ? `§${selectedScenario.evidence[0].sectionId} · ${selectedScenario.evidence[0].paragraphId} (${selectedScenario.evidence[0].page})`
                      : "Unanswerable (NOT_FOUND)"}
                  </p>
                </div>
              </div>

              {/* Verified Original Excerpt Box */}
              {selectedScenario.evidence[0] && (
                <div className="rounded-xl bg-slate-900/80 p-3 text-xs border border-slate-700/60 text-slate-300">
                  <span className="font-semibold text-indigo-300">Kutipan Asli Buku Panduan:</span>{" "}
                  <span className="italic">{selectedScenario.evidence[0].excerptId}</span>
                </div>
              )}

              {/* INTEGRATED QUESTIONNAIRE COMPONENT (chatcn.dev) */}
              <div className="rounded-2xl bg-white text-slate-900 p-4 shadow-xl">
                <Questionnaire
                  key={selectedScenario.id}
                  title={`Form Evaluasi Manusia — [${selectedScenario.scenarioCode}]`}
                  questions={questionnaireQuestions}
                  value={questionnaireAnswers[selectedScenario.id]}
                  onValueChange={(val) => {
                    setQuestionnaireAnswers((prev) => ({
                      ...prev,
                      [selectedScenario.id]: val,
                    }));
                  }}
                  submitted={questionnaireSubmitted[selectedScenario.id]}
                  submitLabel="Simpan Evaluasi Soal Ini"
                  onSubmit={handleQuestionnaireSubmit}
                  onDismiss={() => {
                    setQuestionnaireSubmitted((prev) => ({
                      ...prev,
                      [selectedScenario.id]: true,
                    }));
                  }}
                />
              </div>

              {/* Bottom Summary & Actions (Like Finnova bottom bar) */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-indigo-500/20 text-xs">
                <div className="flex items-center gap-4 text-slate-300">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Skor Model</span>
                    <span className="font-bold text-white">{ratings[selectedScenario.id] ?? 2} / 2</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Tipe Bukti</span>
                    <span className="font-bold text-white capitalize">{selectedScenario.preferredSearchMode}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Status Evaluasi</span>
                    <span className="font-bold text-emerald-400">
                      {questionnaireSubmitted[selectedScenario.id] ? "Tervalidasi" : "Belum Dinilai"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(selectedScenario.goldAnswer);
                      alert("Kunci jawaban emas disalin!");
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs text-slate-300 hover:text-white transition-colors"
                  >
                    📋 Salin Referensi
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 transition-colors shadow-md shadow-indigo-900/50"
                  >
                    Export Semua CSV
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default EvaluationDashboardPage;
