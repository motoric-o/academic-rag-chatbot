/**
 * ScenarioPanel — how the system works end to end (pipeline), the user scenarios
 * the prototype supports, and the three run modes. Text only describes what the
 * code in this repository actually does.
 *
 * Owner: Member D (Week 4).
 */

import {
  ArrowRight,
  BookOpenText,
  Braces,
  CircleHelp,
  Database,
  FileSearch,
  GitCompareArrows,
  MapPin,
  MessageSquareText,
  PlayCircle,
  Scale,
  SearchX,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { W4, pct } from "../../data/week4";

const PIPELINE = [
  {
    icon: <MessageSquareText />,
    title: "1 · Pertanyaan",
    body: "Mahasiswa mengetik pertanyaan (EN). Di mode replay, pertanyaan dicocokkan ke qid eval set.",
  },
  {
    icon: <Database />,
    title: "2 · Retrieval beku",
    body: "Hybrid BM25 + dense (BAAI/bge-m3, FAISS IndexFlatIP), RRF k=60 atas korpus EN 50 pasal, chunk 384 token. Cache 5 passage; 4 teratas diumpankan.",
  },
  {
    icon: <Braces />,
    title: "3 · Prompt + kontrak",
    body: "rag_v1: jawab hanya dari passage bernomor, singkat, akhiri dengan 'Sources: [n]', atau tepat 'NOT_FOUND'.",
  },
  {
    icon: <Sparkles />,
    title: "4 · Generator",
    body: "14 konfigurasi: Qwen3 0.6B–8B (fp16/8-bit/4-bit) lokal + GPT-OSS 20B/120B & Qwen3.8 27B via Groq.",
  },
  {
    icon: <FileSearch />,
    title: "5 · Parser",
    body: "generation/parser.py → answer_text, cited_ids, abstained, format_ok. Output rusak dihitung salah, tidak dibuang.",
  },
  {
    icon: <Scale />,
    title: "6 · Evaluasi",
    body: "Fakta kunci (strict/soft), sitasi, abstensi, kelas K1–K11, efisiensi, NLI faithfulness, LLM judge.",
  },
  {
    icon: <MapPin />,
    title: "7 · Jejak sumber",
    body: "Setiap sitasi dipetakan ke Bab › Pasal › P#·S# › Halaman PDF (cetak) › Baris di Buku Panduan asli (ID).",
  },
];

export function ScenarioPanel() {
  const q27 = W4.systems.find((s) => s.key === "qwen3.8-27b");
  const unansN = W4.typeCounts.unanswerable ?? 0;
  const scenarios = [
    {
      icon: <BookOpenText />,
      title: "S1 · Bertanya aturan & memverifikasi sumber",
      who: "Mahasiswa",
      steps: [
        "Buka Chat, pilih model & presisi, ketik pertanyaan (mis. jam kelas KP per minggu).",
        "Jawaban ringkas tampil dengan chip [n] per kalimat; arahkan kursor untuk melihat kutipan passage.",
        "Panel 'Jejak sumber' menunjukkan Bab, pasal, P#·S#, halaman PDF (dan nomor cetak), serta baris — dengan kalimat asli Bahasa Indonesia.",
        "Klik 'Buka pasal lengkap' untuk membaca pasal utuh dengan kalimat yang disorot.",
      ],
      expect: "Jawaban spesifik (angka/syarat) + rujukan yang bisa dicek manual dalam < 1 menit.",
    },
    {
      icon: <SearchX />,
      title: "S2 · Pertanyaan di luar Buku Panduan",
      who: "Mahasiswa",
      steps: [
        `Tanyakan hal yang tidak diatur (mis. skor TOEFL kelulusan) — ${unansN} soal test sejenis.`,
        "Sistem yang patuh menjawab NOT_FOUND; UI menampilkan kartu 'belum ditemukan' (bukan jawaban karangan).",
        "Bila model menambahkan sitasi setelah NOT_FOUND, UI memberi label pelanggaran format (K6).",
      ],
      expect: `Penolakan tepat. Contoh: ${q27 ? `Qwen3.8 27B menolak ${pct(q27.unans.exact_not_found, 0)} soal tak terjawab` : "model terbaik menolak semua"}.`,
    },
    {
      icon: <GitCompareArrows />,
      title: "S3 · Membandingkan model",
      who: "Peneliti / dosen",
      steps: [
        "Halaman Compare: satu pertanyaan, konteks identik, 2–3 model berdampingan (+ Telemetry latensi/token/VRAM).",
        "Halaman Hasil Uji › Perbandingan Model: skenario E1 (ukuran), E2 (kuantisasi), E3 (lokal vs hosted) dengan CI 95%.",
        "Per Soal: matriks 110 soal × 14 konfigurasi; klik ikon chat untuk membuka jawaban replay model tertentu.",
      ],
      expect: "Perbedaan jawaban, sitasi, dan abstensi terlihat sekilas; klaim selalu disertai CI.",
    },
    {
      icon: <CircleHelp />,
      title: "S4 · Audit kualitas jawaban",
      who: "Anggota tim / reviewer",
      steps: [
        "Ringkasan: audit processing entry (parser ulang = field tersimpan, 0 error layanan, test split SHA-256 cocok).",
        "Kelas K1–K11 memisahkan benar-bersumber, sitasi lemah, abstain wajar vs berlebihan, jawaban palsu, format gagal.",
        "Akurasi & Evaluasi: inspeksi 10 skenario Member D sampai level paragraf/kalimat + kuesioner penilaian.",
      ],
      expect: "Setiap angka dapat ditelusuri ke results/week4_eval_d/per_prediction.jsonl.gz.",
    },
  ];

  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <section className="frost rounded-3xl p-5">
        <h3 className="text-sm font-semibold text-slate-800">Alur sistem (fixed RAG pipeline)</h3>
        <p className="mt-1 text-xs text-slate-500">
          Semua model menerima konteks & prompt yang sama; yang berubah hanya generator. Karena itu perbedaan hasil dapat diatribusikan ke model.
        </p>
        <ol className="mt-4 grid gap-2 md:grid-cols-4 xl:grid-cols-7">
          {PIPELINE.map((p, i) => (
            <li key={p.title} className="relative rounded-2xl border border-[var(--edge)] bg-[var(--inset-bg)] p-3">
              <span className="grid size-8 place-items-center rounded-xl border border-[var(--edge)] bg-[var(--frost-bg)] text-slate-700 [&_svg]:size-4">{p.icon}</span>
              <p className="mt-2 text-[12.5px] font-semibold text-slate-900">{p.title}</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">{p.body}</p>
              {i < PIPELINE.length - 1 && (
                <ArrowRight className="absolute top-5 -right-2.5 z-10 hidden size-4 rounded-full border border-[var(--edge)] bg-[var(--frost-bg)] p-0.5 text-slate-500 xl:block" />
              )}
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {scenarios.map((sc) => (
          <article key={sc.title} className="frost rounded-3xl p-5">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[var(--edge)] bg-[var(--inset-bg)] text-slate-700 [&_svg]:size-4.5">{sc.icon}</span>
              <div>
                <h4 className="text-[14px] font-semibold text-slate-800">{sc.title}</h4>
                <p className="text-[11px] text-slate-400">Aktor: {sc.who}</p>
              </div>
            </div>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-[12.5px] leading-relaxed text-slate-600">
              {sc.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p className="mt-3 rounded-xl bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-800 ring-1 ring-emerald-200/60 dark:bg-emerald-500/10">
              <b>Hasil yang diharapkan:</b> {sc.expect}
            </p>
          </article>
        ))}
      </section>

      <section className="frost grid gap-4 rounded-3xl p-5 md:grid-cols-3">
        {[
          { icon: <PlayCircle />, t: "replay (default)", d: "Menyajikan prediksi tersimpan dari runs/ (E1/E2/E3). Tanpa GPU dan tanpa API key — cocok untuk demo & penilaian." },
          { icon: <Sparkles />, t: "live-hosted", d: "Memanggil Groq secara langsung; butuh GROQ_API_KEY di server dan kuota free tier. Kunci tidak pernah dikirim ke browser." },
          { icon: <ShieldAlert />, t: "live-local", d: "Ditujukan untuk mesin GPU Member A (RTX 3070). Backend saat ini belum memanggil model lokal secara langsung: permintaan live-local dilayani lewat replay." },
        ].map((m) => (
          <div key={m.t} className="flex gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-slate-200/70 text-slate-600 [&_svg]:size-4">{m.icon}</span>
            <div>
              <p className="text-[13px] font-semibold text-slate-800">Mode {m.t}</p>
              <p className="text-[11.5px] leading-relaxed text-slate-500">{m.d}</p>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
