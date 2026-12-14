# Laporan Week 4 — Member D (Teofilus Juan Puapadang)

**Branch:** `feat/member-d-week4-final-evaluation` (dari `development` @ `839fcf5`)
**Peran:** Frontend & evaluasi berbasis model (spec §0.2): Chat, Sources, app shell, faithfulness/NLI, LLM judge, error taxonomy, E5, `scripts/evaluate*.py`, `results/`.
**Tanggal:** 14 Desember 2026

Semua angka di dokumen ini dibangkitkan oleh `scripts/evaluate_week4_test.py` dari file prediksi di `runs/`; tabel lengkap ada di `results/week4_eval_d/report.md`.

---

## 1. Status tugas Week 4 (roadmap #roadmap-project)

| Tugas roadmap Member D | Status | Bukti |
|---|---|---|
| Jalankan NLI `faithfulness.py` pada output dev + E1/E2/E3 test (M6) | **Selesai** — 14 sistem test (4.620 prediksi) + semua run dev yang punya konteks (E3 hosted dev, E4 retrieved/oracle dev). Model `cross-encoder/nli-deberta-v3-base` (snapshot 6c749ce dari cache HuggingFace laptop Member D, dijalankan offline di CPU) | Sidecar `faithfulness_results.json` per run (dibaca `report.py` Member B), `results/week4_eval_d/report.md` §7, `nli_dev_summary.json`, `nli_validation.json`; metode & validasi §9 |
| Jalankan LLM judge `judge.py` (M6) | **Selesai** — 4.620 prediksi → 1.204 jawaban unik, semuanya dinilai (1.080 oleh LLM judge, 124 jawaban trivial `NOT_FOUND`/kosong oleh aturan). Judge: Claude (claude-opus-5-5), bukan model yang diuji, rubrik 0/1/2 yang sama dengan `BATCH_JUDGE_SYSTEM_PROMPT`; API Gemini tidak terjangkau dari workspace | `results/week4_eval_d/judge_ratings.json`, `judge_cache.jsonl` (per jawaban: rating + alasan), `report.md` §8; validasi vs strict §9a |
| E5: per tipe soal, kepatuhan format, abstensi, error taxonomy | **Selesai** | §5–§7, `results/week4_eval_d/` |
| Verifikasi Chat, Sources, Compare, Telemetry & Eval Dashboard terhadap replay E1/E2/E3 asli | **Selesai** | §10; backend replay + frontend diuji end-to-end (Playwright) |
| Tambahan dari Member D | **Selesai** | Audit processing entry, kelas jawaban K1–K11, jejak sumber Bab/Halaman/Baris, efisiensi jawaban, halaman **Hasil Uji**, dokumentasi skenario |

---

## 2. Apakah pengujian 110 soal sudah dilakukan? — **Ya, lengkap dan terverifikasi**

| Pemeriksaan | Hasil |
|---|---|
| Kunci test split | SHA-256 dihitung ulang dengan `validate_eval.split_sha256` = `8414dd11…` = isi `data/eval/eval_set.test.sha256` → **cocok** |
| Kelengkapan | 14 konfigurasi × 110 soal × 3 ulangan = **4.620 baris**, tiap sistem 330/330, tidak ada qid hilang/asing, 0 duplikat `(qid, repeat_idx)` |
| Error layanan | **0** (lokal Member A: 11 sistem; hosted Member C: 3 sistem × 330) |
| Prompt identik | 110/110 soal memakai `prompt_hash` yang sama di ke-14 sistem → konteks top-4 & template benar-benar sama |
| Hitung ulang independen | Strict correctness + CI 95% hasil skrip Member D **sama persis** dengan `results/report_tables.md` Member B untuk ke-14 sistem (mis. Qwen3.8 27B 80,6% [73,3; 87,9], Qwen3 0.6B 4-bit 11,8% [6,4; 18,2]) |

---

## 3. Processing entry: dari jawaban model sampai label

```
raw_output (teks model)
   └─ generation/parser.py (Member C) ── answer_text · cited_ids · abstained (= persis "NOT_FOUND") · format_ok
        └─ keyfact.py / citation.py / abstention.py (Member B) ── strict, soft recall, presisi/recall sitasi, abstensi
             └─ answer_classes.py (Member D) ── kelas K1–K11 + jejak sumber + efisiensi
                  └─ error_taxonomy.py (Member D) ── tag error (boleh >1 per jawaban)
```

**Audit parser:** setiap `raw_output` di-parse ulang lalu dibandingkan field per field dengan `parsed` yang tersimpan → **0 mismatch dari 4.620**.

**Temuan penting (pelanggaran kontrak, bukan halusinasi).** Qwen3-1.7B (fp16/8-bit/4-bit) **tidak pernah** menulis `NOT_FOUND` persis; ia menulis `NOT_FOUND` lalu menambahkan `Sources: [1]`. Parser (sesuai kontrak §8) mencatatnya `abstained = false`, sehingga di laporan Member B abstention recall 1.7B = 0% dan false-answer = 100%. Secara isi, model ini menolak **93,3%** soal tak terjawab. Kelas baru **K6 "Menolak, format dilanggar"** memisahkan kasus ini dari jawaban karangan. Strict correctness **tidak diubah** (tetap dihitung salah sesuai kontrak). Detail ada di `docs/handoffs/d_to_b.md`.

| Sistem | NOT_FOUND tepat | Menolak tapi format dilanggar | Total menolak secara isi |
|---|---:|---:|---:|
| Qwen3 1.7B (semua presisi) | 0,0% | 93,3% | 93,3% |
| Qwen3 4B 4-bit | 60,0% | 33,3% | 93,3% |
| GPT-OSS 20B | 84,4% | 8,9% | 93,3% |
| Qwen3 8B 4/8-bit, GPT-OSS 120B, Qwen3.8 27B | 100% | 0% | 100% |

---

## 4. Skenario sistem

**Alur (fixed RAG pipeline).** Pertanyaan → retrieval beku (BM25 + BAAI/bge-m3, RRF k=60, chunk 384 token, cache 5 passage, 4 teratas diumpankan) → prompt `rag_v1` + kontrak keluaran → generator (14 konfigurasi) → parser → evaluasi → UI (jawaban + jejak sumber). Karena konteks & prompt identik, perbedaan hasil dapat diatribusikan ke generator.

| Skenario | Aktor | Langkah di aplikasi | Hasil yang diharapkan |
|---|---|---|---|
| S1 Bertanya & memverifikasi | Mahasiswa | Chat → pilih model/presisi → tanya → baca chip [n] → panel **Jejak sumber** → "Buka pasal lengkap" | Jawaban ringkas + Bab, pasal, P#·S#, halaman PDF/cetak, baris, kutipan asli ID |
| S2 Di luar Buku Panduan | Mahasiswa | Tanya hal yang tidak diatur (mis. TOEFL) | Kartu "belum ditemukan"; bila model menambah sitasi setelah NOT_FOUND → label K6 |
| S3 Membandingkan model | Peneliti/dosen | Compare (2–3 model) · Hasil Uji › Perbandingan Model (E1/E2/E3) · Per Soal → ikon chat | Perbedaan jawaban/sitasi/abstensi + CI 95% |
| S4 Audit kualitas | Reviewer | Hasil Uji › Ringkasan (audit) · kelas K1–K11 · Evaluasi (10 skenario dev Member D) | Setiap angka dapat ditelusuri ke `per_prediction.jsonl.gz` |

**Mode backend:** `replay` (default, tanpa GPU & tanpa key), `live-hosted` (Groq, key di server). `live-local` tercantum di API tetapi backend saat ini melayaninya lewat replay (belum ada adapter lokal di API — milik Member C).

---

## 5. Skenario perbandingan model

Yang dikunci untuk semua sistem: cache retrieval yang sama, prompt `rag_v1`, greedy (temperature 0), `max_new_tokens` 256, thinking Qwen3 off, 110 soal test, 3 ulangan.

| Eksperimen | Pertanyaan | Yang diubah | Sistem |
|---|---|---|---|
| **E1** Tangga parameter (RQ1) | Bagaimana kualitas berubah dengan jumlah parameter? | Ukuran saja; L-uniform = semua 4-bit NF4, L-best = presisi tertinggi yang dijalankan | 0.6B/1.7B/4B/8B |
| **E2** Kuantisasi (RQ2) | Berapa kualitas yang hilang di 8-bit/4-bit? | Presisi saja pada ukuran sama | 11 konfigurasi lokal |
| **E3** Lokal vs hosted (RQ3) | Model lokal kecil vs hosted besar? | Model, layanan, presisi berubah bersamaan (deskriptif); total vs aktif parameter | Qwen3 8B (3 presisi) vs GPT-OSS 20B/120B, Qwen3.8 27B |

**Hasil (strict key-fact correctness, CI 95% bootstrap per soal):**

| Konfigurasi | Eksperimen | Strict [CI 95%] | Format OK | Median kata | Benar & ringkas | Stabil 3 ulangan |
|---|---|---|---:|---:|---:|---:|
| Qwen3.8 27B · Groq | E3 | **80,6%** [73,3; 87,9] | 97,0% | 34 | 65,5% | 94,5% |
| Qwen3 8B fp16 | E1+, E3 | 72,7% [64,5; 80,9] | 100% | 34 | 62,7% | 100% |
| Qwen3 4B 8-bit | E2 | 70,9% [61,8; 79,1] | 100% | 40 | 53,6% | 100% |
| Qwen3 8B 8-bit | E1 L-best, E2, E3 | 70,0% [60,9; 79,1] | 100% | 32 | 60,0% | 100% |
| Qwen3 8B 4-bit | E1 L-uniform, E2, E3 | 69,1% [60,9; 77,3] | 100% | 26,5 | 58,2% | 100% |
| Qwen3 4B fp16 | E1 L-best, E2 | 68,2% [59,1; 76,4] | 100% | 39 | 47,3% | 100% |
| GPT-OSS 120B · Groq | E3 | 65,5% [57,0; 73,6] | 97,9% | 22 | 61,5% | 51,8% |
| GPT-OSS 20B · Groq | E3 | 62,1% [53,0; 70,9] | 91,8% | 20 | 54,9% | 67,3% |
| Qwen3 4B 4-bit | E1 L-uniform, E2 | 61,8% [52,7; 70,9] | 99,1% | 38,5 | 43,6% | 100% |
| Qwen3 1.7B fp16 | E1 L-best, E2 | 48,2% [39,1; 57,3] | 98,2% | 29 | 35,5% | 100% |
| Qwen3 1.7B 8-bit | E2 | 46,4% [36,4; 55,5] | 95,5% | 30 | 34,5% | 100% |
| Qwen3 1.7B 4-bit | E1 L-uniform, E2 | 40,9% [30,9; 50,0] | 93,6% | 25 | 31,8% | 100% |
| Qwen3 0.6B fp16 | E1 L-best, E2 | 15,4% [9,1; 22,7] | 49,1% | 22 | 14,5% | 100% |
| Qwen3 0.6B 4-bit | E1 L-uniform, E2 | 11,8% [6,4; 18,2] | 61,8% | 0 | 11,8% | 100% |

**Bacaan:**
- **E1:** L-uniform naik 12% → 41% → 62% → 69% (0.6B→8B). Lonjakan terbesar di bawah 4B; CI 4B dan 8B beririsan. Empat titik = tren empiris, bukan *scaling law* (slope log10 Member A: 0,517 [0,233; 0,643]).
- **E2:** di 0.6B versi 4-bit hampir selalu menjawab NOT_FOUND (abstain berlebihan 47% jawaban). Di 1.7B CI selisih berpasangan fp16–4-bit tidak memuat nol tetapi tidak signifikan setelah koreksi Holm; mulai 4B CI selisihnya memuat nol (inkonklusif). Puncak VRAM 8B 4-bit ±40% dari fp16 (laporan efisiensi Member B).
- **E3:** Qwen3.8 27B memimpin. GPT-OSS-120B tidak lebih baik dari Qwen3 8B lokal walau 14× lebih besar → parameter **aktif** (5,1B) lebih menjelaskan daripada total. GPT-OSS paling sering abstain berlebihan (120B: 9,1%) dan paling tidak stabil antar-ulangan (52–67%), sedangkan semua run lokal deterministik (100%).
- Tidak ada konfigurasi lokal yang mencapai target demo 80% (§11.7); hanya Qwen3.8 27B.

---

## 6. Klasifikasi kelas jawaban (pemetaan kelas)

Setiap jawaban mendapat tepat **satu** kelas (saling lepas, total 100% per sistem). Aturan dicek berurutan; yang pertama cocok dipakai.

| Kode | Kelas | Aturan | Kelompok |
|---|---|---|---|
| K1 | Benar & bersumber | strict correct **dan** ≥1 passage yang disitasi beririsan dengan pasal gold | benar |
| K2 | Benar, sitasi lemah | strict correct, tetapi sitasi tidak menunjuk pasal gold | benar |
| K3 | Menolak dengan tepat | soal tak terjawab & jawaban persis `NOT_FOUND` | benar |
| K4 | Sebagian benar | sebagian fakta kunci ada | kurang |
| K5 | Abstain wajar | soal terjawab, `NOT_FOUND`, bukti gold **tidak** ada di top-4 (retrieval meleset) | kurang |
| K6 | Menolak, format dilanggar | `NOT_FOUND` + sitasi, atau kalimat pertama "…not mentioned/specified…" tanpa fakta kunci (≤40 kata) | kurang |
| K7 | Abstain berlebihan | soal terjawab, `NOT_FOUND`, bukti gold **ada** di top-4 | salah |
| K8 | Salah | menjawab, nol fakta kunci | salah |
| K9 | Jawaban palsu | soal tak terjawab tetapi model menjawab | salah |
| K10 | Format gagal | `format_ok = false` dan bukan penolakan | salah |
| K11 | Error layanan | panggilan gagal | salah |

Precedence: K11 → K6 → K10 → (tak terjawab: K3/K9) → (abstain: K5/K7) → K1/K2 → K4 → K8. K1+K2+K3 = strict correctness Member B.

**Distribusi total (4.620 jawaban):** K1 45,3% · K2 1,1% · K3 9,5% · K4 20,3% · K5 1,1% · K6 5,0% · K7 6,3% · K8 3,6% · K9 0,6% · K10 7,1% · K11 0%. Per sistem: `results/week4_eval_d/report.md` §3.

**Error taxonomy** (`error_taxonomy.py`, diperbarui): pencocokan fakta kunci kini memakai normalisasi yang sama dengan scorer strict Member B (angka, kata bilangan, persen), batas sitasi valid = `top_k_context` (4), dan tag baru `wrong_citation` (sitasi valid tetapi tidak satu pun menunjuk pasal gold). `hallucination` terisi setelah NLI dijalankan; `contradiction` tetap manual.

---

## 7. Jejak sumber: Bab · Halaman · Baris

Model membaca korpus **Inggris**, tetapi mahasiswa memeriksa **PDF asli berbahasa Indonesia**. `src/regqa/analysis/source_locator.py` memetakan setiap kalimat bukti ke:

```
Bab 8 › §8.5 Pelaksanaan Kelas Kerja Praktik › P1 · S1 · Hal. 69 (cetak 62) · baris 5–6
"1. Peserta KP wajib menghadiri pertemuan kelas KP dan bertemu dengan koordinator KP dalam sesi kelas selama tiga jam per minggu."
```

**Definisi:** *Bab* = angka pertama ID pasal; *Halaman* = halaman fisik PDF (kontrak 2026-11-22) dan *nomor cetak* di footer (= fisik − 7); *Baris* = baris teks tidak kosong ke-n pada halaman itu (urutan baca `get_text("text", sort=True)`, footer tidak dihitung — ekstraksi yang sama dengan `parse_pdf` Member B); *P#/S#* = paragraf/kalimat versi `evidence_search.py` (sama dengan frontend).

**Metode penyejajaran EN → ID:**
1. 25 pasal berisi teks memiliki jumlah baris EN = ID (terjemahan per baris) → baris *i* EN = baris *i* PDF (keyakinan **tinggi**).
2. Pasal lain: blok paragraf disejajarkan, posisi karakter dipetakan proporsional, lalu dikunci dengan angka/kode yang sama (60, IN281, 2.0, URL) dalam jendela ±3 baris (**sedang** bila ada jangkar angka, **perkiraan** bila tidak).

**Validasi:** 16/16 kutipan yang dianotasi manual (skenario dev Member D + aturan numerik) jatuh pada baris yang memuat kalimat asli Indonesia yang benar; contoh §8.5 di atas dicek langsung ke PDF (baris 5–6). 1.379/1.379 kalimat korpus mendapat lokasi (123 tinggi, 484 sedang, 772 perkiraan — mayoritas "perkiraan" berasal dari tabel kurikulum §7.1/§7.2).

**Atribusi per jawaban:** setiap klaim jawaban dicocokkan ke kalimat terbaik di passage yang disitasi (angka/kode berbobot 3×), lalu dilokasikan. Hasil: 89–94% jawaban model ≥1.7B didukung kalimat dari pasal gold, sisanya dari pasal lain (`results/week4_eval_d/report.md` §6). Ini dukungan **leksikal** untuk menunjukkan *di mana memeriksa*; dukungan logis (entailment) diukur NLI.

---

## 8. Efisiensi jawaban (singkat tetapi jelas)

*Benar & ringkas* = strict correct dan panjang ≤ min(80, maks(25, 2× panjang jawaban gold)) kata.

- Terbaik: Qwen3.8 27B 65,5%, Qwen3 8B fp16 62,7%, GPT-OSS 120B 61,5%.
- GPT-OSS paling ringkas (median 20–22 kata; ±13 fakta kunci per 100 kata) tetapi lebih sering melewatkan fakta (soft recall 73–75%).
- Qwen3 4B paling bertele-tele (median 38–40 kata, 1,6× panjang gold).
- UI chat menampilkan jumlah kata setiap jawaban, dan halaman Hasil Uji › Perbandingan Model › Efisiensi memplot panjang vs ketepatan.

---

## 9. NLI faithfulness & LLM judge — hasil, metode, cara menjalankan ulang

### 9a. LLM judge (selesai)

- **Cakupan:** 4.620 prediksi test → 1.204 jawaban unik (jawaban identik antar-ulangan/antar-sistem dinilai sekali). 1.080 dinilai LLM; 124 jawaban trivial dinilai aturan (`NOT_FOUND` → 2 bila soal tak terjawab, 0 bila terjawab; keluaran kosong → 0).
- **Judge:** Claude (`claude-opus-5-5`), **bukan** model yang diuji, dengan rubrik 0/1/2 yang sama persis dengan `BATCH_JUDGE_SYSTEM_PROMPT` (2 = inti benar & lengkap, 1 = sebagian/ada elemen hilang, 0 = salah/kontradiksi/menjawab soal tak terjawab). Gemini (`gemini-2.5-flash-lite`) tidak terjangkau dari workspace; skrip Gemini tetap ada dan dapat dijalankan ulang memakai cache yang sama. Setiap rating menyimpan alasan singkat di `results/week4_eval_d/judge_cache.jsonl` sehingga bisa diaudit.
- **Hasil (rating 2 = benar penuh):** Qwen3.8-27B 82,4% · gpt-oss-120b 77,6% · Qwen3-8B fp16 73,6% · Qwen3-8B 8bit 72,7% · gpt-oss-20b 71,8% · Qwen3-8B 4bit 70,9% · Qwen3-4B 68–70% · Qwen3-1.7B 50–58% · Qwen3-0.6B 12–26%. Urutan sama dengan strict key-fact → kesimpulan E1/E3 tidak berubah.
- **Validasi terhadap strict:** setuju 64–93% per sistem, Cohen's κ 0,29–0,76 (tertinggi 27B). Ketidaksepakatan terbesar dijelaskan oleh dua hal yang dapat diperiksa: (1) **false positive strict** — 78 prediksi lolos strict tetapi dinilai 0, terbanyak `test_b_02` ("72 → B atau B+?"): jawaban "B+" lolos karena fakta kunci `B` cocok di dalam "B+" (diteruskan ke Member B, `docs/handoffs/d_to_b.md` §4); (2) penolakan non-kontrak Qwen3-1.7B (K6) pada soal tak terjawab benar secara isi (rating 2) tetapi gagal strict.

### 9b. NLI faithfulness (selesai)

- **Model:** `cross-encoder/nli-deberta-v3-base` (snapshot 6c749ce, dicek SHA-256), CPU, offline. Klaim = kalimat jawaban setelah dibersihkan (markdown, bullet, penanda `[n]`, judul berakhiran ":" dan fragmen < 3 kata dibuang). Klaim didukung bila P(entailment) ≥ 0,5.
- **Perbaikan metode (premis jendela):** pada uji awal, kalimat yang dikutip **persis** dari passage hanya mendapat P(entailment) ≈ 0,01 bila premisnya passage utuh ±250 token — cross-encoder MNLI dilatih dengan premis 1–2 kalimat. Karena itu premis diganti menjadi jendela 1–3 kalimat berurutan dari keempat passage (6 kandidat teratas per klaim menurut kecocokan leksikal, angka berbobot 2×), lalu diambil entailment maksimum (gaya SummaC). Mode lama tetap tersedia: `REGQA_NLI_PREMISE=passage`.
- **Validasi tanpa label manusia** (`scripts/validate_nli.py`, `results/week4_eval_d/nli_validation.json`): jawaban gold terhadap konteksnya sendiri vs jawaban gold soal lain terhadap konteks yang sama. Hasil (30 soal): mode jendela — gold di konteks sendiri 61,7% vs konteks soal lain 10,0% (selisih 51,7 poin); passage utuh — 63,3% vs 15,0% (48,3 poin). Jawaban model yang dinilai judge 2 lebih faithful daripada yang dinilai 0 (59,1% vs 40,0%). Mode jendela memberi pemisahan sedikit lebih baik dan 2–3× lebih cepat.
- **Hasil test (hanya jawaban yang memuat klaim):** faithfulness 50–57% untuk Qwen3-1.7B/4B, 60–66% Qwen3-8B, 67–73% hosted (Qwen3.8-27B 67,2%, gpt-oss-20b 73,3%, gpt-oss-120b 68,6%). Jawaban benar (K1–K2) lebih faithful daripada jawaban sebagian (K4) di 12 dari 13 sistem. Kelompok salah (K8–K9) kecil (n = 3–27) dan sering tetap faithful karena mengutip pasal yang keliru dengan benar, jadi faithfulness ≠ kebenaran. Rincian per kelompok ada di `report.md` §7. Angka absolut bersifat **konservatif**: NLI tidak mengenali ringkasan lintas-kalimat dan jawaban ya/tidak beralasan, sehingga gold pun tidak mencapai 100%. Gunakan untuk membandingkan sistem, bukan sebagai tingkat halusinasi mutlak.
- **Dev** (`results/week4_eval_d/nli_dev_summary.json`, jawaban yang memuat klaim): E3 hosted dev — Qwen3.8-27B 83,7%, gpt-oss-20b 79,2%, gpt-oss-120b 78,8%. E4 Qwen3-8B 4bit — konteks retrieved 76,0% vs oracle 76,9%: konteks oracle hampir tidak mengubah kesetiaan, jadi selisih akurasi E4 berasal dari *menemukan* bukti, bukan dari cara model memakainya. Qwen3-0.6B di E4 hampir selalu `NOT_FOUND` (0–9 jawaban). E0 closed-book tidak punya konteks, jadi tidak dinilai.

### 9c. Menjalankan ulang (Windows PowerShell, dari root repo)

```powershell
uv sync --extra dev --extra gemini
# NLI (CPU ±1 jam untuk test; resumable per sistem lewat sidecar)
uv run python scripts/evaluate_week4_test.py --faithfulness
uv run python scripts/run_nli_dev.py
uv run python scripts/validate_nli.py --n 30
# Judge: pakai rating yang sudah ada di cache, tanpa panggilan API
uv run python scripts/run_judge_week4.py --cache-only
#   (atau judge ulang dengan Gemini: hapus judge_cache.jsonl, isi GEMINI_API_KEY di .env, lalu --max-calls 200)
# Bangun ulang laporan + data dashboard
uv run python scripts/evaluate_week4_test.py
```

---

## 10. Prototype aplikasi (frontend) — yang baru

| Bagian | Perubahan |
|---|---|
| **Chat → Jejak sumber** (baru) | Per sitasi: Bab › pasal (judul ID) › P#·S# › Hal. PDF (cetak) › baris + kutipan asli ID / teks EN yang dibaca model, label keyakinan; tombol "Buka pasal lengkap" menyorot kalimat buktinya |
| **Chat → Hasil uji** (baru) | Jika pertanyaan = salah satu 110 soal test, tampil kelas K1–K11 model itu, % fakta kunci, jumlah kata, dan jawaban gold |
| **Chat → penolakan non-kontrak** | `NOT_FOUND` + sitasi kini tampil sebagai kartu "belum ditemukan" dengan label pelanggaran format (K6), bukan teks mentah |
| **Halaman Hasil Uji** (baru, Alt+6) | Ringkasan (KPI, konfigurasi terbaik, temuan, peringkat + CI + pita kelas), Perbandingan Model (E1/E2/E3 + efisiensi + heatmap E5), Per Soal (matriks 110 × 14, filter, ikon chat yang membuka jawaban replay model tersebut), Skenario Sistem |
| Verifikasi end-to-end | `uvicorn` replay + `vite`; Chat, Sources, Compare, Telemetry, Evaluasi, Hasil Uji dibuka tanpa error konsol; jawaban replay E1/E2/E3 tersaji dengan sitasi asli |

Menjalankan: `docker compose up --build` atau `uv run uvicorn regqa.api.main:app --app-dir src` + `cd frontend && npm run dev` → http://localhost:5173.

---

## 11. Keterbatasan

1. Judge adalah satu LLM (Claude), bukan panel; validasinya terhadap strict key-fact, bukan manusia. NLI bersifat konservatif (lihat §9b) dan hanya menilai dukungan dari 4 passage yang diberikan.
2. Human rating & kappa overlap di-*waive* (CONTRACT_CHANGES 2026-12-10); judge divalidasi terhadap metrik deterministik, bukan manusia.
3. Strict key-fact tidak mendeteksi kontradiksi; kelas K4/K8 bergantung pada kelengkapan varian `key_facts`.
4. Atribusi sumber bersifat leksikal; baris berlabel "perkiraan" perlu dicek ±2 baris.
5. K6 memakai pola teks yang konservatif (hanya kalimat pertama, ≤40 kata, nol fakta kunci); kasus lain tetap dihitung sebagai jawaban.
6. Latensi hanya sebanding antar-run RTX 3070; Colab & hosted tidak dibandingkan langsung.
7. n = 110 → CI lebar; selisih di dalam CI dilaporkan inkonklusif.

---

## 12. File yang ditambah/diubah (scope Member D)

- **Baru:** `src/regqa/analysis/source_locator.py`, `src/regqa/analysis/answer_classes.py`, `scripts/evaluate_week4_test.py`, `scripts/run_judge_week4.py` (+ `--cache-only`), `scripts/run_nli_dev.py`, `scripts/validate_nli.py`, `.mailmap`, `tests/eval/test_week4_member_d.py`, `results/week4_eval_d/*`, `frontend/src/features/results/*`, `frontend/src/features/chat/SourceTrail.tsx`, `frontend/src/features/chat/TestVerdict.tsx`, `frontend/src/lib/sourceTrail.ts` (+ test), `frontend/src/data/week4.ts`, `frontend/src/data/week4Results.json`, `frontend/src/data/sourceLocator.json`, `docs/MEMBER_D_WEEK4_REPORT.md`, `docs/handoffs/d_to_b.md`, `docs/handoffs/d_to_c.md`.
- **Diubah:** `src/regqa/evaluation/faithfulness.py` (batch + cache + metadata + premis jendela + pembersihan klaim), `src/regqa/evaluation/judge.py` (judge batch resumable), `src/regqa/analysis/error_taxonomy.py` (normalisasi, top-k 4, `wrong_citation`), `frontend/src/App.tsx` (halaman Hasil Uji), `frontend/src/features/chat/AnswerCard.tsx`, `frontend/src/features/chat/ChatPage.tsx` (seed model), `README.md` (bagian Member D).
- **Tidak menyentuh** scope A/B/C; usulan lintas scope ditulis di `docs/handoffs/`.
- **Tes:** Python 126 lulus (109 sebelumnya + 17 baru); frontend 34 lulus (28 + 6), `tsc -b` bersih, ESLint 0 error.
