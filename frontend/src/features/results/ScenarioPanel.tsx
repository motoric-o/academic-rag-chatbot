/**
 * ScenarioPanel — how the system works end to end (pipeline), the user scenarios
 * the prototype supports, and the three run modes. Text only describes what the
 * code in this repository actually does.
 *
 * Owner: Member D (Week 4).
 */

import { W4, pct } from "../../data/week4";

const PIPELINE = [
  {
    title: "1 · Pertanyaan",
    body: "Mahasiswa mengetik pertanyaan (EN). Di mode replay, pertanyaan dicocokkan ke qid eval set.",
  },
  {
    title: "2 · Retrieval beku",
    body: "Hybrid BM25 + dense (BAAI/bge-m3, FAISS IndexFlatIP), RRF k=60 atas korpus EN 50 pasal, chunk 384 token. Cache 5 passage; 4 teratas diumpankan.",
  },
  {
    title: "3 · Prompt + kontrak",
    body: "rag_v1: jawab hanya dari passage bernomor, singkat, akhiri dengan 'Sources: [n]', atau tepat 'NOT_FOUND'.",
  },
  {
    title: "4 · Generator",
    body: "14 konfigurasi: Qwen3 0.6B–8B (fp16/8-bit/4-bit) lokal + GPT-OSS 20B/120B & Qwen3.8 27B via Groq.",
  },
  {
    title: "5 · Parser",
    body: "generation/parser.py → answer_text, cited_ids, abstained, format_ok. Output rusak dihitung salah, tidak dibuang.",
  },
  {
    title: "6 · Evaluasi",
    body: "Fakta kunci (strict/soft), sitasi, abstensi, kelas K1–K11, efisiensi, NLI faithfulness, LLM judge.",
  },
  {
    title: "7 · Jejak sumber",
    body: "Setiap sitasi dipetakan ke Bab › Pasal › P#·S# › Halaman PDF (cetak) › Baris di Buku Panduan asli (ID).",
  },
];

const MODES = [
      { t: "replay (default)", d: "Menyajikan prediksi tersimpan dari runs/ (E1/E2/E3). Tanpa GPU dan tanpa API key — cocok untuk demo & penilaian." },
      { t: "live-hosted", d: "Mengirim pertanyaan ke layanan model yang diatur di server. Kunci tidak pernah dikirim ke browser." },
      { t: "live-local", d: "Ditujukan untuk mesin GPU Member A (RTX 3070). Backend saat ini belum memanggil model lokal secara langsung: permintaan live-local dilayani lewat replay." },
];

const STEPS = [
  { title: "Pertanyaan diketik", body: "Pakai kata-kata sendiri. Tidak perlu tahu nama pasalnya." },
  { title: "Bagian buku yang cocok dicari", body: "Sistem mencari kata yang sama sekaligus kalimat yang artinya mirip." },
  { title: "Model membaca, lalu menjawab", body: "Model hanya boleh memakai bagian buku yang ditemukan, bukan ingatannya sendiri." },
  { title: "Rujukannya diperiksa", body: "Jawaban harus menyebut bagian yang dipakai. Kalau tidak ada di buku, model harus mengatakannya." },
  { title: "Halaman aslinya ditunjukkan", body: "Kalimat yang dipakai diberi stabilo, jadi siapa pun bisa mencocokkannya." },
];

export function ScenarioPanel() {
  const q27 = W4.systems.find((s) => s.key === "qwen3.8-27b");
  const unansN = W4.typeCounts.unanswerable ?? 0;
  const scenarios = [
    {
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
      title: "S3 · Membandingkan model",
      who: "Peneliti / dosen",
      steps: [
        "Halaman Compare: satu pertanyaan, konteks identik, 2–3 model berdampingan (+ Telemetry latensi/token/VRAM).",
        "Halaman Hasil Uji › Antar model: skenario E1 (ukuran), E2 (kuantisasi), E3 (lokal vs hosted) dengan CI 95%.",
        "Per Soal: matriks 110 soal × 14 konfigurasi; klik ikon chat untuk membuka jawaban replay model tertentu.",
      ],
      expect: "Perbedaan jawaban, sitasi, dan abstensi terlihat sekilas; klaim selalu disertai CI.",
    },
    {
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
    <div className="[overflow-wrap:anywhere]">
      <ol className="max-w-3xl border-t border-[var(--edge)]">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] border-b border-[var(--edge)] py-5">
            <span className="font-editorial text-[1.6rem] leading-none text-slate-500">{i + 1}</span>
            <div>
              <h3 className="font-editorial text-[1.4rem] leading-tight text-slate-900">{s.title}</h3>
              <p className="mt-1.5 max-w-[58ch] text-[15px] leading-relaxed text-slate-600">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-6 max-w-[62ch] text-[15px] leading-relaxed text-slate-500">
        Semua model mendapat bagian buku dan petunjuk yang sama. Jadi kalau hasilnya berbeda, penyebabnya modelnya.
      </p>

      <details className="mt-10 max-w-3xl border-y border-[var(--edge)]">
        <summary className="flex min-h-14 cursor-pointer items-center text-[15px] font-semibold text-slate-900">Rincian teknis untuk laporan</summary>
        <dl className="pb-8 text-[14px] leading-relaxed text-slate-600 [&_dd]:mb-5 [&_dt]:font-semibold [&_dt]:text-slate-900">
          {PIPELINE.map((p) => (
            <div key={p.title}><dt>{p.title}</dt><dd>{p.body}</dd></div>
          ))}
          {scenarios.map((sc) => (
            <div key={sc.title}>
              <dt>{sc.title} ({sc.who})</dt>
              <dd>
                <ol className="list-decimal pl-5">{sc.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                Hasil yang diharapkan: {sc.expect}
              </dd>
            </div>
          ))}
          {MODES.map((m) => (
            <div key={m.t}><dt>Mode {m.t}</dt><dd>{m.d}</dd></div>
          ))}
        </dl>
      </details>
    </div>
  );
}
