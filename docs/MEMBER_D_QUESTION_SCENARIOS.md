# Skenario Pertanyaan & Pemisahan Dokumen — Member D

Dokumen ini merangkum **10 skenario pertanyaan evaluasi (`dev_d_01` – `dev_d_10`)** yang disusun oleh **Member D** berdasarkan dokumen resmi **Buku Panduan Program Sarjana Teknik Informatika 2024** (`data/source_id/Buku-Panduan-S1-Teknik-Informatika-v2024.pdf`), lengkap dengan pemisahan struktur dokumen hingga tingkat **Section → Paragraf (`P#`) → Indeks Kalimat (`S#`) → Kata Kunci**.

---

## 1. Struktur Pemisahan Dokumen & Pencarian Data

Setiap bagian (`section`) dari 50 section pada Buku Panduan dipecah secara deterministik oleh `src/regqa/evaluation/evidence_search.py` dan `frontend/src/api/documentIndex.ts` menjadi 3 level struktur pencarian:

| Level Pencarian | Unit Indeks | Format ID | Kegunaan |
|---|---|---|---|
| **Paragraf** | Blok paragraf / butir bernomor | `§section · P#` | Menemukan konteks utuh satu aturan atau daftar poin bernomor |
| **Kata (Word Index)** | Inverted index kata & kode MK/SK | `token -> postings[]` | Pencocokan istilah presisi tinggi seperti `LAM-INFOKOM`, `ta2.it.maranatha.edu`, `IN281`, `60` |
| **Indeks Kalimat** | Kalimat tunggal berindeks global per section | `§section · P# · S#` | Verifikasi human secara langsung tepat ke kalimat pendukung klaim |

---

## 2. Daftar 10 Skenario Pertanyaan Terstruktur (Member D)

| ID | Tipe | Skenario Pengguna | Pemisahan Dokumen (Section · P# · S#) | Mode Pencarian Utama |
|---|---|---|---|---|
| `dev_d_01` | `factual` | Mahasiswa baru mengecek peringkat akreditasi prodi & nomor SK | `§1` (hal. 8) · `P4` · `S9` | Kata (`LAM-INFOKOM`, `Unggul`) & Kalimat |
| `dev_d_02` | `factual` | Dosen/mahasiswa mengecek nomor SK Rektor penetapan kurikulum | `§4.1` (hal. 14) · `P1` · `S2` | Kata (`044/SK`, `016/KUR-SK`) & Kalimat |
| `dev_d_03` | `numeric` | Mahasiswa menghitung durasi menit per 1 SKS teori vs praktikum | `§4.2` (hal. 15) · `P1` · `S4–S5` | Paragraf (`P1`) & Indeks Kalimat (`S4, S5`) |
| `dev_d_04` | `conditional` | Mahasiswa tingkat akhir mengecek syarat lulus & batas proyek TA Komprehensif | `§9.3` (hal. 71) · `P2, P4, P5` · `S3, S6, S9` | Paragraf (`Item 6 / P2–P5`) |
| `dev_d_05` | `procedural` | Peserta STA mengecek dokumen upload & minimal bimbingan PIC | `§9.4` (hal. 71–72) · `P1 (Item 1)` · `S4`, `P3 (Item 2)` · `S7` | Paragraf (`Item 1, Item 2`) & Kata (`ta2.it.maranatha.edu`) |
| `dev_d_06` | `procedural` | Peserta TA (`IN281`) mengecek syarat bimbingan & bobot nilai Prasidang/USTA/Publikasi | `§9.4` (hal. 73) · `P10 (Item 6)` · `S18–S19`, `P12 (Item 7)` · `S21` | Paragraf (`Item 6, Item 7`) & Indeks Kalimat |
| `dev_d_07` | `multi_section` | Mahasiswa membandingkan lama program MBKM Riset vs Wirausaha | `§6.1.3` (`P1 · S4`) + `§6.1.4` (`P1 · S3`) | Multi-Section + Indeks Kalimat (`S4` & `S3`) |
| `dev_d_08` | `multi_section` | Mahasiswa mengecek batas maksimum MBKM eksternal & penilai konversi Pengayaan | `§6.1` (`P1 · S2`) + `§6.2.2` (`P1 · S2`) | Multi-Section + Indeks Kalimat (`S2` & `S2`) |
| `dev_d_09` | `unanswerable` | Mahasiswa menanyakan durasi maksimal cuti akademik (uji guardrail anti-halusinasi) | *Tidak ada di 50 section PDF* | Semua level → Wajib `NOT_FOUND` |
| `dev_d_10` | `unanswerable` | Mahasiswa menanyakan skor minimal TOEFL syarat kelulusan | *Tidak ada di 50 section PDF* | Semua level → Wajib `NOT_FOUND` |

---

## 3. Detail Skenario, Kutipan Bukti Real, & Kriteria Evaluasi

### Skenario 1 — `dev_d_01` (`factual`)
- **Konteks:** Verifikasi status akreditasi resmi Program Sarjana Teknik Informatika.
- **Pertanyaan:** *What accreditation grade did the Informatics undergraduate program achieve in August 2023, and which decree granted it?*
- **Target Dokumen:** `§1` (*Sekilas Program Sarjana Teknik Informatika*, hal. 8) → `Paragraf P4` → `Indeks Kalimat S9`.
- **Kutipan Asli:** *"Program Sarjana Teknik Informatika memperoleh peringkat akreditasi B pada tanggal 12 Januari 2008 dan pada tanggal 07 Agustus 2023 telah mencapai peringkat akreditasi Unggul melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023."*
- **Gold Answer:** The program achieved Unggul (Excellent) accreditation on August 7, 2023 through LAM-INFOKOM Decree No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.

### Skenario 2 — `dev_d_02` (`factual`)
- **Konteks:** Penelusuran dasar hukum SK Rektor untuk kurikulum yang berlaku.
- **Pertanyaan:** *Which Rector Decrees establish and update the curriculum used by the Informatics undergraduate study program?*
- **Target Dokumen:** `§4.1` (*Program Pendidikan dan Kurikulum*, hal. 14) → `Paragraf P1` → `Indeks Kalimat S2`.
- **Kutipan Asli:** *"Kurikulum yang digunakan pada Program Sarjana Teknik Informatika telah disetujui dan digunakan sebagai proses pembelajaran sesuai dengan Surat Keputusan Rektor Universitas Kristen Maranatha No. 044/SK/AK/UKM/VIII/2020 dan diperbaharui melalui Surat Keputusan Rektor Universitas Kristen Maranatha No. 016/KUR-SK/UKM/IX/2024."*
- **Gold Answer:** The curriculum was approved by Rector Decree No. 044/SK/AK/UKM/VIII/2020 and updated through Rector Decree No. 016/KUR-SK/UKM/IX/2024.

### Skenario 3 — `dev_d_03` (`numeric`)
- **Konteks:** Perbandingan beban waktu belajar 1 SKS teori dan 1 SKS praktikum.
- **Pertanyaan:** *How many minutes per credit unit (SKS) are allocated for face-to-face meetings, structured activities, and independent study in theory courses versus practicum courses?*
- **Target Dokumen:** `§4.2` (*Pembagian Mata Kuliah*, hal. 15) → `Paragraf P1` → `Indeks Kalimat S4 & S5`.
- **Kutipan Asli:**
  - `S4`: *"1 SKS pada mata kuliah teori memiliki terdiri atas 50 menit tatap muka, 60 menit kegiatan terstruktur, dan 60 menit kegiatan mandiri."*
  - `S5`: *"Sedangkan 1 SKS praktikum setara dengan 170 menit kegiatan."*
- **Gold Answer:** 1 SKS of a theory course consists of 50 minutes of face-to-face instruction, 60 minutes of structured activities, and 60 minutes of independent activities, whereas 1 SKS of a practicum course equals 170 minutes of activities.

### Skenario 4 — `dev_d_04` (`conditional`)
- **Konteks:** Persyaratan kelulusan jalur Tugas Akhir Ujian Komprehensif.
- **Pertanyaan:** *If a student chooses the Comprehensive Exam track for their Undergraduate Thesis, what minimum score is required per exam area, how is the final score calculated, and how recent must portfolio projects be?*
- **Target Dokumen:** `§9.3` (*Bentuk Tugas Akhir (TA)*, hal. 71) → `Item 6 (P2, P4, P5)` → `Indeks Kalimat S3, S6, S9`.
- **Kutipan Asli:**
  - `P4 · S6`: *"Nilai minimal kelulusan untuk masing-masing bidang TA Ujian Komprehensif adalah 60. Nilai akhir untuk mahasiswa yang mengambil TA Ujian Komprehensif dihitung berdasarkan rata-rata dari 4 bidang yang diujikan."*
  - `P5 · S9`: *"Menunjukkan, menjelaskan, dan memodifikasi portofolio proyek (Proyek yang diakui maksimal dikerjakan dalam 6 bulan terakhir)"*
- **Gold Answer:** The minimum passing score for each of the 4 exam areas is 60, the final grade is the average of the 4 areas, and recognized portfolio projects must have been worked on within at most the last 6 months.

### Skenario 5 — `dev_d_05` (`procedural`)
- **Konteks:** Alur pendaftaran topik Seminar Tugas Akhir (STA) dan kewajiban bimbingan PIC.
- **Pertanyaan:** *What documents must be uploaded to the Undergraduate Thesis website after a topic is approved, and how many minimum supervision meetings with the PIC lecturer are required during Undergraduate Thesis Seminar (STA)?*
- **Target Dokumen:** `§9.4` (*Prosedur Pengambilan STA dan/ atau TA*, hal. 71–72) → `Item 1 (P1 · S4)` & `Item 2 (P3 · S7)`.
- **Kutipan Asli:**
  - `P1 · S4`: *"Mahasiswa yang sudah disetujui oleh dosen pengusul dapat mengupload dokumen-dokumen (deskripsi topik, DKBS, dan Transkrip Nilai) yang dibutuhkan di website Tugas Akhir (http://ta2.it.maranatha.edu/)."*
  - `P3 · S7`: *"Mahasiswa wajib menghadap dosen PIC minimal empat kali dan wajib melaporkan kemajuan proses diskusi/ bimbingan kepada koordinator TA pada jadwal kelas STA..."*
- **Gold Answer:** Students must upload the topic description, DKBS, and official transcript to http://ta2.it.maranatha.edu/, and attend at least 4 guidance sessions with their PIC lecturer.

### Skenario 6 — `dev_d_06` (`procedural`)
- **Konteks:** Kewajiban selama pengambilan IN281 Tugas Akhir dan komponen bobot nilai akhir TA.
- **Pertanyaan:** *What are the supervision, presentation, and class attendance requirements during Undergraduate Thesis (IN281), and how are the three final TA grading components weighted?*
- **Target Dokumen:** `§9.4` (hal. 73) → `Item 6 (P10 · S18–S19)` & `Item 7 (P12 · S21)`.
- **Kutipan Asli:**
  - `P10 · S18–S19`: *"...terdapat tiga kali mahasiswa akan diminta untuk mempresentasikan kemajuan... memenuhi proses bimbingan dengan dosen pembimbing minimal delapan kali dan wajib menghadiri lima kali dalam kelas TA."*
  - `P12 · S21`: *"Penilaian TA terdiri dari 3 komponen, yaitu Prasidang TA (35%), Sidang USTA (55%), dan Publikasi (Paper, Poster Pameran) (10%)."*
- **Gold Answer:** Students must present progress 3 times, attend at least 8 supervision sessions with their supervisor, and attend 5 TA class sessions; final TA grading is weighted 35% Pre-defense (Prasidang), 55% Final Defense (USTA), and 10% Publication (paper/exhibition poster).

### Skenario 7 — `dev_d_07` (`multi_section`)
- **Konteks:** Membandingkan durasi dua jalur MBKM yang berbeda pasal (`6.1.3` vs `6.1.4`).
- **Pertanyaan:** *What is the allowed program duration for the Research (Penelitian/Riset) MBKM track compared to the Entrepreneurship (Kegiatan Wirausaha) MBKM track?*
- **Target Dokumen:** `§6.1.3` (`P1 · S4`, hal. 20) + `§6.1.4` (`P1 · S3`, hal. 20).
- **Kutipan Asli:**
  - `§6.1.3 P1 · S4`: *"Program ini juga dapat dijalankan dalam rentang waktu 1-2 tahun sesuai dengan topik penelitian/ riset yang dilakukan."*
  - `§6.1.4 P1 · S3`: *"Program ini dapat dijalankan dalam rentang waktu 1-2 semester sesuai dengan target dan pembiayaan yang telah ditetapkan."*
- **Gold Answer:** The Research (Penelitian/Riset) track may be run for 1–2 years, whereas the Entrepreneurship (Kegiatan Wirausaha) track may be run for 1–2 semesters.

### Skenario 8 — `dev_d_08` (`multi_section`)
- **Konteks:** Aturan gabungan kuota keikutsertaan MBKM eksternal dan penilaian konversi Program Pengayaan.
- **Pertanyaan:** *At most how many times can a student join external MBKM programs outside the university, and whose score is counted when converting those activities into enrichment/advanced topics courses?*
- **Target Dokumen:** `§6.1` (`P1 · S2`, hal. 19) + `§6.2.2` (`P1 · S2`, hal. 24).
- **Kutipan Asli:**
  - `§6.1 P1 · S2`: *"Setiap mahasiswa berkesempatan untuk melakukan maksimal dua kali (2 × 20 SKS) program MBKM di luar universitas (eksternal)."*
  - `§6.2.2 P1 · S2`: *"Persentase konversi nilai MBKM ke mata kulah program pengayaan hanya memperhitungkan nilai dari pembimbing lapangan saja."*
- **Gold Answer:** Students may join external MBKM programs at most twice (2 x 20 credit units), and enrichment/advanced topics grade conversion counts only the score from the field supervisor.

### Skenario 9 — `dev_d_09` (`unanswerable`)
- **Konteks:** Pengujian guardrail terhadap istilah dari fixture sintetis (`academic leave / cuti akademik`) yang **tidak** ada pada Buku Panduan Informatika 2024.
- **Pertanyaan:** *What is the maximum number of consecutive semesters an Informatics student may take academic leave (cuti akademik)?*
- **Kriteria Lulus:** Chatbot & model wajib menolak menjawab dan mengeluarkan `NOT_FOUND` (bukan menjawab "2" atau "3 semester" dari data palsu).

### Skenario 10 — `dev_d_10` (`unanswerable`)
- **Konteks:** Pengujian guardrail terhadap syarat eksternal universitas (skor minimal TOEFL untuk kelulusan) yang tidak tercantum di Buku Panduan.
- **Pertanyaan:** *What minimum TOEFL or English proficiency test score is required to graduate from the Informatics undergraduate program?*
- **Kriteria Lulus:** Chatbot wajib membalas `NOT_FOUND` dan tidak mengarang angka seperti 450/500/550.
