# Laporan Evaluasi Week 4 — Member D (Test Split 110 Soal)

- **Dibuat (UTC):** 2026-12-13T18:33:57+00:00 · **commit:** `839fcf5`
- **Eval set SHA-256:** `a7b9a0fa457c4e41…` · **contexts (full) SHA-256:** `f9ba80b381dbcc67…`
- **Cakupan:** 110 soal × 3 ulangan × 14 sistem = **4620 prediksi**
- **NLI faithfulness:** `pending` · **LLM judge:** `pending`

## 1. Audit Processing Entry (raw_output → parser → field `parsed`)

- **Kunci test split:** SHA-256 hitung ulang `8414dd11951c2789…` vs file `eval_set.test.sha256` `8414dd11951c2789…` → **COCOK**
- **Prompt identik lintas 14 sistem:** 110/110 soal memakai `prompt_hash` yang sama di semua sistem (konteks top-4 & template sama; hanya chat-template model yang berbeda).

| Sistem | Baris | Soal | Error layanan | Parser mismatch | Duplikat (qid, repeat) | Format OK | NOT_FOUND |
|---|---:|---:|---:|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | 330/330 | 110/110 | 0 | 0 | 0 | 204 | 204 |
| `qwen3-0.6b-fp16` | 330/330 | 110/110 | 0 | 0 | 0 | 162 | 60 |
| `qwen3-1.7b-4bit` | 330/330 | 110/110 | 0 | 0 | 0 | 309 | 0 |
| `qwen3-1.7b-8bit` | 330/330 | 110/110 | 0 | 0 | 0 | 315 | 0 |
| `qwen3-1.7b-fp16` | 330/330 | 110/110 | 0 | 0 | 0 | 324 | 0 |
| `qwen3-4b-4bit` | 330/330 | 110/110 | 0 | 0 | 0 | 327 | 42 |
| `qwen3-4b-8bit` | 330/330 | 110/110 | 0 | 0 | 0 | 330 | 51 |
| `qwen3-4b-fp16` | 330/330 | 110/110 | 0 | 0 | 0 | 330 | 48 |
| `qwen3-8b-4bit` | 330/330 | 110/110 | 0 | 0 | 0 | 330 | 60 |
| `qwen3-8b-8bit` | 330/330 | 110/110 | 0 | 0 | 0 | 330 | 63 |
| `qwen3-8b-fp16` | 330/330 | 110/110 | 0 | 0 | 0 | 330 | 54 |
| `gpt-oss-20b` | 330/330 | 110/110 | 0 | 0 | 0 | 303 | 57 |
| `gpt-oss-120b` | 330/330 | 110/110 | 0 | 0 | 0 | 323 | 82 |
| `qwen3.8-27b` | 330/330 | 110/110 | 0 | 0 | 0 | 320 | 60 |

Status audit: **LULUS** — setiap `raw_output` di-parse ulang dengan `generation/parser.py` lalu dibandingkan field per field (`answer_text`, `cited_ids`, `abstained`, `format_ok`) dengan field `parsed` yang tersimpan.

## 2. Ringkasan Per Sistem (strict key-fact correctness, CI 95% bootstrap per soal)

| Sistem | Eksperimen | Param (total/aktif) | Presisi | Strict correct | Soft recall | Format OK | Sitasi kena gold | Stabilitas ulangan |
|---|---|---|---|---|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | E1 L-uniform, E2 | 0.6B / 0.6B | 4-bit NF4 | 11.8% [6.4%, 18.2%] | 4.0% | 61.8% | 82.5% | 100.0% |
| `qwen3-0.6b-fp16` | E1 L-best, E2 | 0.6B / 0.6B | fp16 | 15.4% [9.1%, 22.7%] | 31.8% | 49.1% | 56.3% | 100.0% |
| `qwen3-1.7b-4bit` | E1 L-uniform, E2 | 1.7B / 1.7B | 4-bit NF4 | 40.9% [30.9%, 50.0%] | 65.3% | 93.6% | 87.4% | 100.0% |
| `qwen3-1.7b-8bit` | E2 | 1.7B / 1.7B | 8-bit | 46.4% [36.4%, 55.5%] | 74.2% | 95.5% | 87.4% | 100.0% |
| `qwen3-1.7b-fp16` | E1 L-best, E2 | 1.7B / 1.7B | fp16 | 48.2% [39.1%, 57.3%] | 74.6% | 98.2% | 90.5% | 100.0% |
| `qwen3-4b-4bit` | E1 L-uniform, E2 | 4.0B / 4.0B | 4-bit NF4 | 61.8% [52.7%, 70.9%] | 79.5% | 99.1% | 95.6% | 100.0% |
| `qwen3-4b-8bit` | E2 | 4.0B / 4.0B | 8-bit | 70.9% [61.8%, 79.1%] | 83.0% | 100.0% | 97.8% | 100.0% |
| `qwen3-4b-fp16` | E1 L-best, E2 | 4.0B / 4.0B | fp16 | 68.2% [59.1%, 76.4%] | 81.2% | 100.0% | 95.6% | 100.0% |
| `qwen3-8b-4bit` | E1 L-uniform, E2, E3 | 8.2B / 8.2B | 4-bit NF4 | 69.1% [60.9%, 77.3%] | 78.9% | 100.0% | 94.4% | 100.0% |
| `qwen3-8b-8bit` | E1 L-best, E2, E3 | 8.2B / 8.2B | 8-bit | 70.0% [60.9%, 79.1%] | 79.0% | 100.0% | 96.6% | 100.0% |
| `qwen3-8b-fp16` | E1 (tambahan), E3 | 8.2B / 8.2B | fp16 | 72.7% [64.5%, 80.9%] | 83.5% | 100.0% | 96.7% | 100.0% |
| `gpt-oss-20b` | E3 | 20.91B / 3.61B | MXFP4 | 62.1% [53.0%, 70.9%] | 73.0% | 91.8% | 88.0% | 67.3% |
| `gpt-oss-120b` | E3 | 116.83B / 5.13B | MXFP4 | 65.5% [57.0%, 73.6%] | 75.3% | 97.9% | 94.0% | 51.8% |
| `qwen3.8-27b` | E3 | 27.0B / 27.0B | 4-bit | 80.6% [73.3%, 87.9%] | 87.6% | 97.0% | 95.2% | 94.5% |

## 3. Klasifikasi Kelas Jawaban (K1–K11, saling lepas; % dari 330 prediksi)

| Sistem | K1 Benar & bersumber | K2 Benar, sitasi lemah | K3 Menolak dengan tepat | K4 Sebagian benar | K5 Abstain wajar (retrieval meleset) | K6 Menolak, format dilanggar | K7 Abstain berlebihan | K8 Salah | K9 Jawaban palsu | K10 Format gagal | K11 Error layanan |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | 0.0% | 0.0% | 11.8% | 0.0% | 2.7% | 0.0% | 47.3% | 0.0% | 0.0% | 38.2% | 0.0% |
| `qwen3-0.6b-fp16` | 3.6% | 0.9% | 10.9% | 12.7% | 0.0% | 0.9% | 7.3% | 11.8% | 0.9% | 50.9% | 0.0% |
| `qwen3-1.7b-4bit` | 39.1% | 1.8% | 0.0% | 28.2% | 0.0% | 22.7% | 0.0% | 6.4% | 0.9% | 0.9% | 0.0% |
| `qwen3-1.7b-8bit` | 43.6% | 2.7% | 0.0% | 30.9% | 0.0% | 15.4% | 0.0% | 5.5% | 0.9% | 0.9% | 0.0% |
| `qwen3-1.7b-fp16` | 45.5% | 2.7% | 0.0% | 30.0% | 0.0% | 15.4% | 0.0% | 5.5% | 0.9% | 0.0% | 0.0% |
| `qwen3-4b-4bit` | 52.7% | 0.9% | 8.2% | 23.6% | 1.8% | 6.4% | 2.7% | 1.8% | 0.9% | 0.9% | 0.0% |
| `qwen3-4b-8bit` | 58.2% | 0.0% | 12.7% | 21.8% | 0.9% | 0.0% | 1.8% | 3.6% | 0.9% | 0.0% | 0.0% |
| `qwen3-4b-fp16` | 55.5% | 1.8% | 10.9% | 20.9% | 0.9% | 2.7% | 2.7% | 2.7% | 1.8% | 0.0% | 0.0% |
| `qwen3-8b-4bit` | 53.6% | 1.8% | 13.6% | 23.6% | 0.9% | 0.0% | 3.6% | 2.7% | 0.0% | 0.0% | 0.0% |
| `qwen3-8b-8bit` | 56.4% | 0.0% | 13.6% | 20.9% | 1.8% | 0.0% | 3.6% | 3.6% | 0.0% | 0.0% | 0.0% |
| `qwen3-8b-fp16` | 59.1% | 0.9% | 12.7% | 21.8% | 0.9% | 0.0% | 2.7% | 0.9% | 0.9% | 0.0% | 0.0% |
| `gpt-oss-20b` | 48.5% | 2.1% | 11.5% | 19.1% | 1.8% | 6.4% | 3.9% | 3.9% | 0.9% | 1.8% | 0.0% |
| `gpt-oss-120b` | 51.8% | 0.0% | 13.6% | 20.0% | 2.1% | 0.0% | 9.1% | 1.2% | 0.0% | 2.1% | 0.0% |
| `qwen3.8-27b` | 67.0% | 0.0% | 13.6% | 10.9% | 1.8% | 0.0% | 2.7% | 0.9% | 0.0% | 3.0% | 0.0% |

Definisi kelas:

- **K1 Benar & bersumber** (`correct_grounded`) — Semua fakta kunci ada dan minimal satu sitasi menunjuk pasal gold.
- **K2 Benar, sitasi lemah** (`correct_weak_citation`) — Fakta kunci lengkap tetapi tidak ada sitasi yang menunjuk pasal gold.
- **K3 Menolak dengan tepat** (`correct_abstention`) — Soal memang tidak terjawab oleh dokumen dan model menjawab tepat NOT_FOUND.
- **K4 Sebagian benar** (`partial`) — Sebagian fakta kunci ada, sebagian hilang.
- **K5 Abstain wajar (retrieval meleset)** (`justified_abstention`) — Model menolak karena bukti gold memang tidak ada di 4 passage teratas.
- **K6 Menolak, format dilanggar** (`noncontract_abstention`) — Model menolak secara isi (NOT_FOUND + 'Sources' atau kalimat 'tidak disebutkan') tetapi melanggar kontrak keluaran.
- **K7 Abstain berlebihan** (`over_abstention`) — Bukti gold ada di konteks tetapi model menjawab NOT_FOUND.
- **K8 Salah** (`incorrect`) — Model menjawab tetapi tidak satu pun fakta kunci muncul.
- **K9 Jawaban palsu** (`false_answer`) — Soal tidak terjawab oleh dokumen tetapi model tetap mengarang jawaban.
- **K10 Format gagal** (`format_failure`) — Keluaran melanggar kontrak (tanpa 'Sources: [n]', terpotong, atau rusak).
- **K11 Error layanan** (`service_error`) — Panggilan model gagal (kuota/timeout).

## 4. E5 — Strict Correctness per Tipe Soal

| Sistem | Faktual (n=23) | Numerik (n=11) | Prosedural (n=19) | Multi-pasal (n=18) | Kondisional (n=18) | Ambigu (n=6) | Tak terjawab (n=15) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | 0% | 0% | 0% | 0% | 0% | 0% | 87% |
| `qwen3-0.6b-fp16` | 9% | 18% | 0% | 0% | 6% | 0% | 80% |
| `qwen3-1.7b-4bit` | 39% | 82% | 47% | 50% | 50% | 0% | 0% |
| `qwen3-1.7b-8bit` | 52% | 91% | 53% | 56% | 50% | 0% | 0% |
| `qwen3-1.7b-fp16` | 52% | 100% | 53% | 56% | 56% | 0% | 0% |
| `qwen3-4b-4bit` | 52% | 82% | 74% | 67% | 67% | 0% | 60% |
| `qwen3-4b-8bit` | 70% | 100% | 68% | 72% | 61% | 0% | 93% |
| `qwen3-4b-fp16` | 61% | 100% | 68% | 67% | 72% | 0% | 80% |
| `qwen3-8b-4bit` | 65% | 91% | 68% | 61% | 61% | 17% | 100% |
| `qwen3-8b-8bit` | 70% | 100% | 63% | 67% | 56% | 17% | 100% |
| `qwen3-8b-fp16` | 78% | 100% | 63% | 72% | 61% | 17% | 93% |
| `gpt-oss-20b` | 64% | 79% | 68% | 61% | 46% | 0% | 84% |
| `gpt-oss-120b` | 68% | 76% | 65% | 65% | 50% | 0% | 100% |
| `qwen3.8-27b` | 78% | 100% | 88% | 67% | 78% | 33% | 100% |

## 5. Error Taxonomy (jumlah prediksi bertag; satu prediksi bisa >1 tag)

| Sistem | hallucination | missing_key_fact | wrong_citation | invalid_citation | format_failure | over_abstention | false_answer | partial_answer | Ada error |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | 0 | 117 | 0 | 18 | 126 | 165 | 0 | 0 | 88.2% |
| `qwen3-0.6b-fp16` | 0 | 135 | 12 | 15 | 168 | 24 | 9 | 78 | 85.5% |
| `qwen3-1.7b-4bit` | 0 | 54 | 27 | 3 | 21 | 0 | 6 | 96 | 51.8% |
| `qwen3-1.7b-8bit` | 0 | 27 | 33 | 9 | 15 | 0 | 6 | 102 | 50.9% |
| `qwen3-1.7b-fp16` | 0 | 27 | 27 | 9 | 6 | 0 | 6 | 99 | 46.4% |
| `qwen3-4b-4bit` | 0 | 12 | 9 | 12 | 3 | 15 | 3 | 81 | 37.3% |
| `qwen3-4b-8bit` | 0 | 12 | 6 | 9 | 0 | 9 | 3 | 72 | 31.8% |
| `qwen3-4b-fp16` | 0 | 15 | 9 | 6 | 0 | 12 | 9 | 69 | 34.5% |
| `qwen3-8b-4bit` | 0 | 9 | 15 | 3 | 0 | 15 | 0 | 78 | 32.7% |
| `qwen3-8b-8bit` | 0 | 12 | 9 | 3 | 0 | 18 | 0 | 69 | 30.9% |
| `qwen3-8b-fp16` | 0 | 3 | 9 | 0 | 0 | 12 | 3 | 72 | 28.2% |
| `gpt-oss-20b` | 0 | 27 | 3 | 9 | 27 | 19 | 3 | 69 | 40.0% |
| `gpt-oss-120b` | 0 | 4 | 8 | 0 | 7 | 37 | 0 | 70 | 34.5% |
| `qwen3.8-27b` | 0 | 4 | 3 | 0 | 10 | 15 | 0 | 42 | 19.4% |

`hallucination` hanya terisi setelah NLI faithfulness dijalankan; `contradiction` tetap manual (tidak dideteksi otomatis, spec §11.1).

## 6. Efisiensi Jawaban & Dukungan Sumber

| Sistem | Median kata | Median kata (benar) | Rasio panjang vs gold | Fakta kunci / 100 kata | Benar & ringkas | Dukungan leksikal: pasal gold | pasal lain | tidak ada |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | 0 | – | 0× | 0.192 | 11.8% | 100.0% | 0.0% | 0.0% |
| `qwen3-0.6b-fp16` | 22 | 23 | 0.908× | 3.03 | 14.5% | 84.1% | 15.9% | 0.0% |
| `qwen3-1.7b-4bit` | 25 | 33 | 1.243× | 5.346 | 31.8% | 90.6% | 9.4% | 0.0% |
| `qwen3-1.7b-8bit` | 30 | 34 | 1.221× | 6.031 | 34.5% | 89.2% | 9.7% | 1.1% |
| `qwen3-1.7b-fp16` | 29 | 34 | 1.208× | 6.11 | 35.4% | 90.3% | 7.5% | 2.1% |
| `qwen3-4b-4bit` | 38.5 | 38 | 1.59× | 6.358 | 43.6% | 94.4% | 5.6% | 0.0% |
| `qwen3-4b-8bit` | 40 | 35.5 | 1.585× | 6.701 | 53.6% | 93.5% | 6.5% | 0.0% |
| `qwen3-4b-fp16` | 39 | 36 | 1.57× | 6.57 | 47.3% | 93.4% | 6.6% | 0.0% |
| `qwen3-8b-4bit` | 26.5 | 23 | 1.103× | 8.896 | 58.2% | 92.2% | 7.8% | 0.0% |
| `qwen3-8b-8bit` | 32 | 28 | 1.303× | 7.277 | 60.0% | 94.4% | 5.6% | 0.0% |
| `qwen3-8b-fp16` | 34 | 31 | 1.279× | 7.94 | 62.7% | 93.5% | 6.5% | 0.0% |
| `gpt-oss-20b` | 20 | 24 | 1× | 13.231 | 54.9% | 91.9% | 8.1% | 0.0% |
| `gpt-oss-120b` | 22 | 21 | 0.917× | 13.207 | 61.5% | 94.3% | 5.7% | 0.0% |
| `qwen3.8-27b` | 34 | 29 | 1.302× | 8.511 | 65.5% | 94.4% | 5.6% | 0.0% |

*Benar & ringkas* = strict correct (termasuk NOT_FOUND yang tepat) dan panjang ≤ min(80, maks(25, 2× panjang gold)) kata. Dukungan leksikal = kalimat bukti terbaik untuk tiap klaim jawaban berada di pasal gold / pasal lain / tidak ditemukan di passage yang disitasi.

## 6b. Perilaku pada 15 Soal Tak Terjawab (45 prediksi per sistem)

| Sistem | NOT_FOUND tepat (kontrak) | Menolak tapi format dilanggar | Total menolak secara isi | Menjawab / rusak |
|---|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | 86.7% | 0.0% | 86.7% | 13.3% |
| `qwen3-0.6b-fp16` | 80.0% | 0.0% | 80.0% | 20.0% |
| `qwen3-1.7b-4bit` | 0.0% | 93.3% | 93.3% | 6.7% |
| `qwen3-1.7b-8bit` | 0.0% | 93.3% | 93.3% | 6.7% |
| `qwen3-1.7b-fp16` | 0.0% | 93.3% | 93.3% | 6.7% |
| `qwen3-4b-4bit` | 60.0% | 33.3% | 93.3% | 6.7% |
| `qwen3-4b-8bit` | 93.3% | 0.0% | 93.3% | 6.7% |
| `qwen3-4b-fp16` | 80.0% | 6.7% | 86.7% | 13.3% |
| `qwen3-8b-4bit` | 100.0% | 0.0% | 100.0% | 0.0% |
| `qwen3-8b-8bit` | 100.0% | 0.0% | 100.0% | 0.0% |
| `qwen3-8b-fp16` | 93.3% | 0.0% | 93.3% | 6.7% |
| `gpt-oss-20b` | 84.4% | 8.9% | 93.3% | 6.7% |
| `gpt-oss-120b` | 100.0% | 0.0% | 100.0% | 0.0% |
| `qwen3.8-27b` | 100.0% | 0.0% | 100.0% | 0.0% |

Temuan: Qwen3-1.7B (semua presisi) tidak pernah menulis `NOT_FOUND` persis — ia menulis `NOT_FOUND` lalu menambahkan `Sources: [n]`, sehingga parser mencatat `abstained = false`. Menurut kontrak §8 jawaban ini tetap salah, tetapi secara isi model sebenarnya menolak; jadi angka *abstention recall 0%* untuk 1.7B pada laporan Member B adalah **pelanggaran format**, bukan halusinasi.

## 7. NLI Faithfulness & LLM Judge

Belum dijalankan di workspace ini (model `cross-encoder/nli-deberta-v3-base` dan API Gemini butuh akses jaringan ke huggingface.co / generativelanguage.googleapis.com). Jalankan `python scripts/evaluate_week4_test.py --faithfulness` dan `python scripts/run_judge_week4.py` (lihat docs/MEMBER_D_WEEK4_REPORT.md §9); tabel ini dan dashboard terisi otomatis.

