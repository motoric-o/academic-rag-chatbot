# 28 Soal Test Split — Member D (`test_d_01` s/d `test_d_28`)

Dokumentasi lengkap 28 soal evaluasi **test split** jatah **Member D** (`annotator: "D"`) pada [`data/eval/eval_set.jsonl`](../data/eval/eval_set.jsonl).

- **Sumber Data:** Frozen Handbook Corpus [`data/source_en/corpus.json`](../data/source_en/corpus.json) (Buku Panduan S1 Teknik Informatika UKM 2024)
- **Komposisi (28 Soal — seluruhnya berjawaban jelas & akurat dari korpus):**
  - `factual`: **6 soal**
  - `numeric`: **4 soal**
  - `procedural`: **5 soal**
  - `multi_section`: **5 soal**
  - `conditional`: **6 soal**
  - `ambiguous`: **2 soal** (keduanya berjawaban jelas untuk tiap konteks)
- **Status Validasi:** Lolos `validate_eval.py` (`40 dev, 83 test` valid, 0 duplikat terhadap `test_a_*` dan `test_c_*`).

---

## Ringkasan Format

Untuk setiap soal dicantumkan:
1. **ID & Kategori**
2. **Soal Bahasa Sehari-hari / Kata Tidak Baku (Bahasa Indonesia)**
3. **Soal di `eval_set.jsonl` (Conversational English)**
4. **Lokasi Pengambilan Soal (Bab, Seksi, Paragraf/Tabel)**
5. **Jawaban Akurat (`gold_answer`) & `key_facts`**

---

## 1. Factual & Numeric (6 Soal)

### `test_d_01` — Factual
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Eh, prodi Teknik Informatika Maranatha tuh sebenernya kapan sih pertama kali berdiri, terus nomor SK DIKTI waktu awal dibikin sama pas diperbarui nomor berapa ya?"
- **Soal di `eval_set.jsonl`:**
  > *"Hey, when was the Informatics Engineering Undergraduate Program first established, and which DIKTI decrees gave the original and renewed permits?"*
- **Lokasi Pengambilan Soal:** **Bab 1** — Seksi `1` (*Overview of the Informatics Engineering Undergraduate Program*), Paragraf 4
- **Jawaban:** Prodi S1 Teknik Informatika berdiri sejak pertengahan 2003 berdasarkan izin **SK DIKTI No. 928/D/T/2003 tanggal 7 Mei 2003**, dan diperbarui lewat **SK DIKTI No. 2207/D/T/2005 tanggal 11 Juli 2005**.
- **`key_facts`:** `["928/D/T/2003", "7 May 2003"]`, `["2207/D/T/2005", "11 July 2005"]`

### `test_d_02` — Factual
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo mau ngehubungin Kaprodi sama Operational Manager Informatika lewat email, alamat email resminya apa aja sih?"
- **Soal di `eval_set.jsonl`:**
  > *"What are the official email addresses if I need to reach the head of study program and the operational manager of Informatics Engineering?"*
- **Lokasi Pengambilan Soal:** **Bab 10** — Seksi `10` (*Contact of Undergraduate Program in Informatics Engineering*)
- **Jawaban:** Email Kaprodi Informatika adalah **`kaprodi.informatika@maranatha.edu`** dan email Operational Manager adalah **`mo.it@it.maranatha.edu`**.
- **`key_facts`:** `["kaprodi.informatika@maranatha.edu"]`, `["mo.it@it.maranatha.edu"]`

### `test_d_03` — Factual
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Di kurikulum prodi kita, matkul apa aja sih yang ngadopsi materi dari AWS Academy?"
- **Soal di `eval_set.jsonl`:**
  > *"Which courses in our curriculum adopt AWS Academy materials?"*
- **Lokasi Pengambilan Soal:** **Bab 5** — Seksi `5` (*Courses with Certification or Curriculum Adoption*)
- **Jawaban:** Dua mata kuliah yang mengadopsi AWS Academy adalah **Modern Computer Architecture** (*Introduction to Cloud 1 — AWS Academy*) dan **Computer Operating Systems** (*Introduction to Cloud 2 — AWS Academy*).
- **`key_facts`:** `["Modern Computer Architecture", "Introduction to Cloud 1"]`, `["Computer Operating Systems", "Introduction to Cloud 2"]`

### `test_d_04` — Numeric
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Di semester 7 sama semester 8, total jatah SKS-nya masing-masing berapa sih sesuai tabel distribusi matkul?"
- **Soal di `eval_set.jsonl`:**
  > *"How many total credit units are scheduled for semester 7 and semester 8?"*
- **Lokasi Pengambilan Soal:** **Bab 4** — Seksi `4.2.1` (*Course Arrangement Per Semester*), Table 2
- **Jawaban:** Total beban di **Semester 7 adalah 15 SKS** dan di **Semester 8 adalah 10 SKS**.
- **`key_facts`:** `["15"]`, `["10"]`

### `test_d_05` — Numeric
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Pas lagi ngambil Kerja Praktek (KP), kelas KP bareng koordinatornya wajib masuk berapa jam seminggu sih?"
- **Soal di `eval_set.jsonl`:**
  > *"When taking Practical Work (KP), how many hours per week do I have to attend the Practical Work class with the coordinator?"*
- **Lokasi Pengambilan Soal:** **Bab 8** — Seksi `8.5` (*Implementation of Practical Work Class*), Poin 1
- **Jawaban:** Peserta KP wajib menghadiri kelas KP dan bertemu koordinator KP selama **3 jam per minggu** (*three hours per week*).
- **`key_facts`:** `["3 hours", "three hours", "3 hours per week", "three hours per week"]`

### `test_d_06` — Numeric
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo liat tabel konversi nilai PAP di buku panduan, skor akhir minimal berapa biar dapet nilai huruf A?"
- **Soal di `eval_set.jsonl`:**
  > *"According to the Criterion-Referenced Assessment (PAP) conversion table, what final score range do I need to get an A letter grade?"*
- **Lokasi Pengambilan Soal:** **Bab 6** — Seksi `6.2.2` (*Enrichment Program/ Advanced Topics Course*), Table 15
- **Jawaban:** Rentang nilai akhir untuk mendapat huruf **A** adalah **`80 ≤ Nilai Akhir ≤ 100`**.
- **`key_facts`:** `["80", "80 <= Final grade <= 100", "80-100"]`, `["100"]`

---

## 2. Procedural (5 Soal)

### `test_d_07` — Procedural
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Gimana sih caranya ngajuin proposal KP reguler lewat web KP, terus bagian apa aja yang wajib ada di dalem format proposalnya?"
- **Soal di `eval_set.jsonl`:**
  > *"How do I submit a regular Practical Work (KP) proposal on the KP website, and what six sections must be inside the proposal?"*
- **Lokasi Pengambilan Soal:** **Bab 8** — Seksi `8.3` (*Procedure for Taking Practical Work*), Poin 1a–1c
- **Jawaban:** Ajukan proposal KP beserta Form Pengajuan KP, Form Keterangan Instansi, fotokopi Transkrip Nilai terbaru, dan fotokopi DKBS melalui website **`http://kp2.it.maranatha.edu/`** (dibuka 2 kali per semester: sebelum UTS dan sebelum UAS). Format proposal KP terdiri dari 6 bagian: (1) Latar belakang masalah (*Background of the problem*), (2) Rumusan masalah (*Problem formulation*), (3) Tujuan pembahasan (*Objectives of the discussion*), (4) Ruang lingkup kajian (*Scope of the study*), (5) Sumber data (*Data sources*), dan (6) Sistematika penyajian (*Systematics of presentation*).
- **`key_facts`:** `["kp2.it.maranatha.edu"]`, `["Background of the problem"]`, `["Problem formulation"]`, `["Scope of the study"]`, `["Data sources"]`

### `test_d_08` — Procedural
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Abis kelar sidang USKP, berkas administrasi apa aja yang kudu diserahin biar KP-nya resmi beres?"
- **Soal di `eval_set.jsonl`:**
  > *"After finishing the Practical Work Defense Exam (USKP), what administrative documents do I have to turn in to complete Practical Work?"*
- **Lokasi Pengambilan Soal:** **Bab 8** — Seksi `8.6` (*Practical Work Defense Exam (USKP) Procedures*), Poin 4
- **Jawaban:** Berkas administrasi penyelesaian KP yang wajib diserahkan adalah: (1) Form Checklist Kelengkapan Penyelesaian KP (disertai bukti penyerahan CD KP ke Fakultas, Perpustakaan, Instansi, atau Pembimbing), (2) Form Bimbingan (sudah ditandatangani Kaprodi), (3) Form Bimbingan Lapangan, dan (4) Form Alasan Tidak Bimbingan.
- **`key_facts`:** `["Completion Completeness Checklist Form", "CD"]`, `["Supervision Form"]`, `["Field Supervision Form"]`, `["Reason for No Supervision Form"]`

### `test_d_09` — Procedural
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Pas lagi ngerjain TA/Skripsi (IN281), kita kudu presentasi progress berapa kali, bimbingan minimal berapa kali, sama wajib dateng kelas TA berapa kali dalam satu semester?"
- **Soal di `eval_set.jsonl`:**
  > *"While working on Undergraduate Thesis (IN281), how many progress presentations, supervisor meetings, and TA class attendances are required in one semester?"*
- **Lokasi Pengambilan Soal:** **Bab 9** — Seksi `9.4` (*Procedure for Taking STA and/or TA*), Poin 6
- **Jawaban:** Selama satu semester pengerjaan `IN281`, mahasiswa wajib melakukan **3 kali presentasi progress**, memenuhi minimal **8 kali bimbingan** dengan dosen pembimbing, dan hadir minimal **5 kali di kelas TA**.
- **`key_facts`:** `["3", "three times"]`, `["8", "eight times"]`, `["5", "five times"]`

### `test_d_10` — Procedural
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo di Pra-sidang TA tuh siapa aja yang nilai, bobot masing-masing penilainya berapa persen, terus komponen penilaiannya apa aja?"
- **Soal di `eval_set.jsonl`:**
  > *"In the Undergraduate Thesis (TA) Pre-defense, who grades it, what percentage weight does each evaluator hold, and what components are scored?"*
- **Lokasi Pengambilan Soal:** **Bab 9** — Seksi `9.4` (*Procedure for Taking STA and/or TA*), Poin 8
- **Jawaban:** Pra-sidang TA dinilai oleh **Pembimbing (40%)**, **Ketua Penguji (30%)**, dan **Anggota Penguji (30%)**. Komponen penilaiannya meliputi **Presentasi (20%)**, **Laporan (30%)**, serta **Hasil yang Dicapai dan Uji Orisinalitas (50%)**.
- **`key_facts`:** `["40%", "supervisor"]`, `["30%", "lead examiner", "examiner member"]`, `["Presentation", "20%"]`, `["Report", "30%"]`, `["Originality", "50%"]`

### `test_d_11` — Procedural
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Pas sidang akhir USTA, apa sih bedanya komponen nilai dari dosen pembimbing sama dosen penguji (ketua & anggota)?"
- **Soal di `eval_set.jsonl`:**
  > *"During the final USTA Defense, how do the grading components for the supervisor differ from those used by the lead examiner and examiner member?"*
- **Lokasi Pengambilan Soal:** **Bab 9** — Seksi `9.4` (*Procedure for Taking STA and/or TA*), Poin 9
- **Jawaban:** Pembimbing (40%), ketua penguji (30%), dan anggota penguji (30%) sama-sama menilai **Presentasi (20%)**, **Laporan (30%)**, dan **Hasil Akhir (30%)**. Bedanya ada pada komponen **20% sisanya**: pembimbing menilai **Kualitas Bimbingan (Supervision Quality 20%)**, sedangkan ketua penguji dan anggota penguji menilai **Kualitas Tanya Jawab (Quality of Questions and Answers 20%)**.
- **`key_facts`:** `["Supervision Quality", "20%"]`, `["Quality of Questions and Answers", "20%"]`, `["Presentation", "Report", "Final Results"]`

---

## 3. Multi-Section (5 Soal)

### `test_d_12` — Multi-Section
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Dari semester berapa sampe berapa kita wajib ambil matkul dasar di dalam prodi, mulai semester berapa boleh ambil MBKM luar/hybrid, terus total SKS di semester 6, 7, 8 masing-masing berapa?"
- **Soal di `eval_set.jsonl`:**
  > *"In which semesters must students take basic courses inside the Informatics Engineering program before joining external/hybrid MBKM, and how many credit units are scheduled across semesters 6, 7, and 8?"*
- **Lokasi Pengambilan Soal:** **Bab 6** (Seksi `6`, Poin 1 & 3) & **Bab 4** (Seksi `4.2.1`, Table 2)
- **Jawaban:** Mahasiswa wajib mengambil matkul dasar prodi di **semester 1 sampai semester 5**, dan baru boleh mengambil jalur MBKM luar prodi atau hybrid pada **semester 6 sampai semester 8** (maks. 40 SKS luar prodi). Pada Table 2, beban kredit semester 6, 7, dan 8 masing-masing adalah **19 SKS, 15 SKS, dan 10 SKS**.
- **`key_facts`:** `["semester 1 to semester 5", "1 to 5"]`, `["semester 6 to semester 8", "6 to 8"]`, `["19"]`, `["15"]`, `["10"]`

### `test_d_13` — Multi-Section
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Matkul Project Management (IN250) tuh adanya di semester berapa, bobotnya berapa SKS, sama prasyaratnya kudu lulus matkul apa aja?"
- **Soal di `eval_set.jsonl`:**
  > *"Which semester do I take Project Management (IN250) in, how many credit units is it, and what prerequisite courses do I need before taking it?"*
- **Lokasi Pengambilan Soal:** **Bab 4** (Seksi `4.2.1`, Table 7) & **Bab 7** (Seksi `7.1`)
- **Jawaban:** **Project Management (`IN250`)** ada di **Semester 5**, berbobot **3 SKS**, dan memiliki prasyarat **`IN230` Software Engineering** serta **`IN234` Programming Paradigms**.
- **`key_facts`:** `["Semester 5", "5"]`, `["3"]`, `["IN230", "Software Engineering"]`, `["IN234", "Programming Paradigms"]`

### `test_d_14` — Multi-Section
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo matkul pilihan Mobile Programming (IN262) sama Digital Image Processing (IN272) tuh masing-masing berapa SKS sih dan prasyaratnya matkul apa?"
- **Soal di `eval_set.jsonl`:**
  > *"How many credit units are Mobile Programming (IN262) and Digital Image Processing (IN272) worth, and what prerequisites does each require?"*
- **Lokasi Pengambilan Soal:** **Bab 4** (Seksi `4.2.2`, Table 11) & **Bab 7** (Seksi `7.2`)
- **Jawaban:** **Mobile Programming (`IN262`)** berbobot **3 + 1 (4) SKS** dengan prasyarat **`IN234` Programming Paradigms**, sedangkan **Digital Image Processing (`IN272`)** berbobot **2 + 1 (3) SKS** dengan prasyarat **`IN253` Computer Graphics**.
- **`key_facts`:** `["3 + 1", "4"]`, `["IN234", "Programming Paradigms"]`, `["2 + 1", "3"]`, `["IN253", "Computer Graphics"]`

### `test_d_15` — Multi-Section
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Research Group (RG) apa aja sih yang nentuin ketentuan topik buat Kerja Praktek (KP) sama Skripsi/Tugas Akhir (TA)?"
- **Soal di `eval_set.jsonl`:**
  > *"Which Research Groups (RG) govern the permitted topics for both Practical Work (KP) and Undergraduate Thesis (TA)?"*
- **Lokasi Pengambilan Soal:** **Bab 8** (Seksi `8.2`) & **Bab 9** (Seksi `9.2`)
- **Jawaban:** Baik KP maupun TA harus membuat program/aplikasi sesuai ketentuan tiga Research Group: **RG Computer Technology and Software Engineering**, **RG Enterprise System**, dan **RG Intelligence System**.
- **`key_facts`:** `["Computer Technology and Software Engineering"]`, `["Enterprise System"]`, `["Intelligence System"]`

### `test_d_16` — Multi-Section
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Apa sih bedanya tujuan jalur MBKM Asistensi Mengajar di Satuan Pendidikan dibandingin sama jalur Proyek Kemanusiaan?"
- **Soal di `eval_set.jsonl`:**
  > *"How do the objectives of the Teaching Assistance MBKM track differ from those of the Humanitarian Project MBKM track?"*
- **Lokasi Pengambilan Soal:** **Bab 6** (Seksi `6.1.6` & Seksi `6.1.7`)
- **Jawaban:** **Asistensi Mengajar** bertujuan memberi kesempatan mahasiswa yang berminat di pendidikan untuk ikut mengajar di SD/SMP/SMA (kota maupun daerah terpencil) serta membantu pemerataan kualitas dan relevansi pendidikan dasar-menengah. Sedangkan **Proyek Kemanusiaan** bertujuan menyiapkan mahasiswa unggul yang menjunjung nilai kemanusiaan berdasar agama, moral, dan etika serta melatih kepekaan sosial untuk ikut menyelesaikan masalah bencana dan kemanusiaan.
- **`key_facts`:** `["elementary, middle, and high schools", "teaching", "equitable distribution of education quality"]`, `["humanitarian values", "social sensitivity", "disasters", "humanitarian"]`

---

## 4. Conditional (5 Soal)

### `test_d_17` — Conditional
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Di semester 1 tuh mahasiswa kudu ngambil dua-duanya matkul agama (Fenomenologi Agama sama Pendidikan Agama Kristen) atau cukup pilih satu aja sih?"
- **Soal di `eval_set.jsonl`:**
  > *"In semester 1, do I have to take both Phenomenology of Religion (MK060) and Christian Religious Education (MK062), or just pick one?"*
- **Lokasi Pengambilan Soal:** **Bab 4** — Seksi `4.2.1`, Catatan Kaki Table 3
- **Jawaban:** Mahasiswa cukup **memilih salah satu** antara *Phenomenology of Religion* (`MK060`) atau *Christian Religious Education* (`MK062`).
- **`key_facts`:** `["choose one", "one"]`, `["Phenomenology of Religion", "MK060"]`, `["Christian Religious Education", "MK062"]`

### `test_d_18` — Conditional
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo pas KP dosen pembimbingku lagi ga bisa ditemuin karena alasan yang jelas, aku berhak minta diisi form apa?"
- **Soal di `eval_set.jsonl`:**
  > *"If my Practical Work supervisor is unavailable to meet for a clear reason, what form do I have the right to ask them to fill out?"*
- **Lokasi Pengambilan Soal:** **Bab 8** — Seksi `8.4` (*Implementation of Practical Work Supervision*), Poin 2
- **Jawaban:** Peserta KP berhak meminta pembimbing mengisi **Form Alasan Tidak Bimbingan (*Reason for Non-Supervision Form*)** pada Form Kerja Praktek.
- **`key_facts`:** `["Reason for Non-Supervision Form", "Reason for No Supervision Form"]`, `["Practical Work Form"]`

### `test_d_19` — Conditional
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Misalnya aku baru lagi ngambil matkul Seminar TA (IN280) sekarang dan belum lulus, udah boleh sekalian daftar TA (IN281) belom kalo SKS udah >=120, IPK >=2.0, sama KP dapet minimal C?"
- **Soal di `eval_set.jsonl`:**
  > *"If I am currently taking Undergraduate Thesis Seminar (IN280) and haven't passed it yet, can I register for Undergraduate Thesis (IN281) provided I already have at least 120 credits, GPA >= 2.0, and passed KP with grade C or better?"*
- **Lokasi Pengambilan Soal:** **Bab 9** — Seksi `9.1` (*Requirements for taking Undergraduate Thesis*), Poin 4
- **Jawaban:** **Boleh (Ya)**. Syarat poin 4 membolehkan mahasiswa yang **sedang mengambil `IN280` Seminar Tugas Akhir (STA)** atau sudah lulus STA, asalkan sudah menempuh minimal 120 SKS, IPK >= 2.0, dan lulus KP (`IN270`) minimal nilai C.
- **`key_facts`:** `["Yes"]`, `["currently taking", "IN280", "STA"]`

### `test_d_20` — Conditional
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo aku ikutan MBKM di semester 6–8, kudu ngambil semua SKS-nya di luar prodi atau boleh dicampur (hybrid) sama matkul biasa di prodi?"
- **Soal di `eval_set.jsonl`:**
  > *"If I join MBKM in semesters 6 to 8, do I have to take all my credits outside the study program, or can I mix external MBKM with regular courses inside the program?"*
- **Lokasi Pengambilan Soal:** **Bab 6** — Seksi `6` (*Freedom to Learn Independent Campus Program (MBKM)*), Poin 3
- **Jawaban:** **Boleh dicampur (hybrid)**. Mahasiswa dapat mengambil program secara penuh (maksimal 40 SKS di luar prodi) ataupun secara **hybrid** (campuran antara matkul di dalam prodi dan program Kampus Merdeka).
- **`key_facts`:** `["hybrid", "hybridly", "mixture"]`, `["40 credit units", "entirely"]`

### `test_d_21` — Conditional
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo aku ambil KP jalur magang di perusahaan, pas ngajuin proposal KP ada dokumen tambahan yang kudu dilampirin ga sih?"
- **Soal di `eval_set.jsonl`:**
  > *"If I take Practical Work through a company internship, is there an extra document I must attach when submitting my KP proposal?"*
- **Lokasi Pengambilan Soal:** **Bab 8** — Seksi `8.3` (*Procedure for Taking Practical Work*), Poin 1a
- **Jawaban:** **Ya**. Bagi peserta KP magang, pengajuan proposal KP harus disertai **rencana kerja (*work plan / job description*)** dari tempat magang.
- **`key_facts`:** `["Yes"]`, `["work plan", "job description"]`

---

## 5. Factual, Numeric & Conditional Tambahan (5 Soal — Berjawaban Jelas & Akurat)

### `test_d_22` — Factual
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Nilai-nilai karakter apa aja sih yang diturunin khusus buat mahasiswa S1 Teknik Informatika dari 3 nilai utama universitas?"
- **Soal di `eval_set.jsonl`:**
  > *"What are the four core values specifically derived for Informatics Engineering undergraduate students from the university's three main values?"*
- **Lokasi Pengambilan Soal:** **Bab 1** — Seksi `1.4` (*Values*)
- **Jawaban:** Dari 3 nilai utama UKM (*Integrity, Care, Excellence*), empat nilai khusus mahasiswa S1 Teknik Informatika adalah **Respect Others** (saling menghormati sesama mahasiswa, staf IT, dan dosen), **Care for Others** (peduli dan saling membantu), **Teamwork** (kerja sama tim), dan **Achievement** (berprestasi dan inovatif).
- **`key_facts`:** `["Respect Others"]`, `["Care for Others"]`, `["Teamwork"]`, `["Achievement"]`

### `test_d_23` — Numeric
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Di tabel matkul Enrichment Program MBKM, bobot SKS buat matkul magang/riset/wirausaha tuh berapa SKS aja sih, terus matkul MK037 Leadership bobotnya berapa SKS?"
- **Soal di `eval_set.jsonl`:**
  > *"In Table 13 of the MBKM Enrichment Program courses, how many credit units are the enrichment courses worth, and how many credit units is MK037 Leadership?"*
- **Lokasi Pengambilan Soal:** **Bab 6** — Seksi `6.1.10` (*Grade Conversion*), Table 13
- **Jawaban:** Matkul **Enrichment Program** (kode `01–03` dan `04–05` di semua jalur) masing-masing berbobot **8 SKS** dan **4 SKS**, sedangkan matkul **`MK037` Leadership** berbobot **2 SKS**.
- **`key_facts`:** `["8"]`, `["4"]`, `["2", "Leadership"]`

### `test_d_24` — Factual
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo mau nyari atau download format penulisan laporan Kerja Praktek (KP), ngambilnya dari mana ya?"
- **Soal di `eval_set.jsonl`:**
  > *"Where can students download the official writing format template for the Practical Work (KP) report?"*
- **Lokasi Pengambilan Soal:** **Bab 8** — Seksi `8.7` (*Practical Work Report Writing Format*)
- **Jawaban:** Format penulisan laporan Kerja Praktek dapat diunduh melalui **website Fakultas Teknologi Informasi (*Information Technology Faculty website*)**.
- **`key_facts`:** `["Information Technology Faculty website", "Faculty website"]`

### `test_d_25` — Factual
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Di matkul Algoritma dan Struktur Data (IN233), materi struktur data apa aja sih yang diajarin di dalemnya?"
- **Soal di `eval_set.jsonl`:**
  > *"Which data structures are taught in the Algorithms and Data Structures (IN233) course?"*
- **Lokasi Pengambilan Soal:** **Bab 7** — Seksi `7.1` (*Required Courses* — `IN233`)
- **Jawaban:** Matkul `IN233` (*Algorithms and Data Structures*) mengajarkan **Abstract Data Type (ADT)**, **Stack dan Queue** (*array* & *linear list*), **Linear List**, **Tree dan Binary tree**, **Binary search tree**, **AVL Tree**, **Heap**, serta **BTree**.
- **`key_facts`:** `["Abstract Data Type", "ADT"]`, `["Stack", "Queue"]`, `["AVL Tree", "Binary search tree"]`, `["Heap", "BTree"]`

### `test_d_26` — Conditional
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Kalo KP-nya berupa magang di perusahaan, minimal berapa kali sih wajib lapor ke dosen pembimbing dan bukti apa yang kudu dibawa?"
- **Soal di `eval_set.jsonl`:**
  > *"If I do Practical Work as an internship at a company, how often must I report to my supervisor and what evidence must I bring?"*
- **Lokasi Pengambilan Soal:** **Bab 8** — Seksi `8.4` (*Implementation of Practical Work Supervision*), Poin 3
- **Jawaban:** Mahasiswa KP yang magang di perusahaan wajib melapor ke dosen pembimbing **minimal 1 kali dalam sebulan**, dibuktikan dengan **tanda tangan pembimbing** dan catatan materi diskusi pada form bimbingan di Form KP, sambil membawa **rincian tugas dan aktivitas harian** yang sudah dikerjakan.
- **`key_facts`:** `["1", "once a month", "one time a month", "1 (one) time a month"]`, `["signature"]`, `["daily tasks", "activities"]`

---

## 6. Ambiguous (2 Soal)

### `test_d_27` — Ambiguous
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Proposal atau portofolio proyek yang udah dibuat tuh masa berlakunya sampe kapan sih?"
- **Soal di `eval_set.jsonl`:**
  > *"How long is a proposal or project portfolio valid?"*
- **Lokasi Pengambilan Soal:** **Bab 8** (Seksi `8.3` Poin 1g & 2e) & **Bab 9** (Seksi `9.3`)
- **Jawaban:** Tergantung konteksnya:
  - Proposal **KP reguler** yang dinyatakan layak berlaku **1 semester** (harus diambil di semester berikutnya, §8.3 1g).
  - Topik **KP semester antara** yang diterima harus diambil pada **semester antara terdekat** (§8.3 2e).
  - Portofolio proyek untuk **TA jalur Ujian Komprehensif** hanya diakui jika dikerjakan maksimal dalam **6 bulan terakhir** (§9.3).
- **`key_facts`:** `["1 semester", "one semester", "following semester"]`, `["nearest intersession semester"]`, `["6 months", "last 6 months"]`

### `test_d_28` — Ambiguous
- **Soal (Bahasa Tidak Baku / Sehari-hari):**
  > "Upload berkas pendaftarannya tuh ke website yang mana ya?"
- **Soal di `eval_set.jsonl`:**
  > *"Which website do I need to upload my registration documents to?"*
- **Lokasi Pengambilan Soal:** **Bab 8** (Seksi `8.3` Poin 1b & 2b) & **Bab 9** (Seksi `9.4` Poin 1)
- **Jawaban:** Tergantung tahapannya:
  - Pengajuan proposal & kelengkapan pendaftaran **KP** diunggah ke **`http://kp2.it.maranatha.edu/`** (§8.3).
  - Dokumen pendaftaran topik **Seminar TA (STA)** (deskripsi topik, DKBS, Transkrip Akademik) diunggah ke **`http://ta2.it.maranatha.edu/`** (§9.4).
- **`key_facts`:** `["kp2.it.maranatha.edu"]`, `["ta2.it.maranatha.edu"]`
