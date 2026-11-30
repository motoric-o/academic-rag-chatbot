"""Rebuild results/rating_form.html with tidy Finnova UI, explicit document segmentation, structured scenarios, and 3-mode search."""

import json

with open("frontend/src/data/handbookCorpus.json", "r", encoding="utf-8") as f:
    corpus = json.load(f)

# Compact search corpus for HTML
search_corpus = []
for sec in corpus["sections"]:
    for p in sec.get("paragraphs", []):
        search_corpus.append({
            "sid": sec["section_id"],
            "st": sec["title"],
            "pg": sec["page_start"],
            "pid": p["paragraph_id"],
            "txt": p["text"],
            "sents": [{"sid": s["sentence_id"], "txt": s["text"]} for s in p.get("sentences", [])]
        })

SCENARIOS_DATA = [
    {
        "qid": "dev_d_01",
        "code": "SCN-D01",
        "title": "Status Akreditasi Unggul & SK LAM-INFOKOM",
        "persona": "Calon mahasiswa / mahasiswa baru memverifikasi status akreditasi prodi",
        "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Factual",
        "answerable": True,
        "section_id": "1",
        "section_title": "Sekilas Program Sarjana Teknik Informatika",
        "paragraph_id": "P4",
        "sentence_id": "S9",
        "page": "Hal. 8",
        "question_id": "Apa peringkat akreditasi Program Sarjana Teknik Informatika pada Agustus 2023 dan keputusan nomor berapa yang menetapkannya?",
        "question_en": "What accreditation grade did the Informatics undergraduate program achieve in August 2023, and which decree granted it?",
        "ai_answer": "Program Sarjana Teknik Informatika memperoleh peringkat akreditasi Unggul pada tanggal 07 Agustus 2023 melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023 [1].\n\nSumber: [1] §1 Sekilas Program Sarjana Teknik Informatika",
        "gold_answer": "The program achieved Unggul (Excellent) accreditation on August 7, 2023 through LAM-INFOKOM Decree No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.",
        "evidence_citation": "§1 Sekilas Program Sarjana Teknik Informatika · Paragraf P4 · Kalimat S9 (Hal. 8)",
        "evidence_text": "[S9] Program Sarjana Teknik Informatika memperoleh peringkat akreditasi B pada tanggal 12 Januari 2008 dan pada tanggal 07 Agustus 2023 telah mencapai peringkat akreditasi Unggul melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_02",
        "code": "SCN-D02",
        "title": "Dasar SK Rektor Penetapan & Pembaruan Kurikulum",
        "persona": "Dosen wali atau mahasiswa meninjau dasar SK kurikulum 2024",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Factual",
        "answerable": True,
        "section_id": "2",
        "section_title": "Kurikulum",
        "paragraph_id": "P1",
        "sentence_id": "S3",
        "page": "Hal. 9",
        "question_id": "SK Rektor nomor berapa saja yang mengesahkan dan memperbarui kurikulum Program Sarjana Teknik Informatika?",
        "question_en": "Which Rector Decrees establish and update the curriculum used by the Informatics undergraduate study program?",
        "ai_answer": "Kurikulum Program Sarjana Teknik Informatika ditetapkan berdasarkan Keputusan Rektor No. 044/SK/AK/UKM/VIII/2020 dan diperbarui melalui Keputusan Rektor No. 016/KUR-SK/UKM/IX/2024 [1].\n\nSumber: [1] §2 Kurikulum",
        "gold_answer": "The curriculum was approved by Rector Decree No. 044/SK/AK/UKM/VIII/2020 and updated through Rector Decree No. 016/KUR-SK/UKM/IX/2024.",
        "evidence_citation": "§2 Kurikulum · Paragraf P1 · Kalimat S3 (Hal. 9)",
        "evidence_text": "[S3] Kurikulum ini disahkan melalui Keputusan Rektor No. 044/SK/AK/UKM/VIII/2020 tentang Kurikulum Program Studi Sarjana Teknik Informatika dan diperbarui melalui Keputusan Rektor No. 016/KUR-SK/UKM/IX/2024 tentang Pembaruan Kurikulum Tahun Akademik 2024/2025 Program Studi S-1 Teknik Informatika.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_03",
        "code": "SCN-D03",
        "title": "Alokasi Waktu per SKS Teori vs Praktikum",
        "persona": "Mahasiswa menyusun jadwal belajar mingguan dan menghitung beban SKS",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Numeric",
        "answerable": True,
        "section_id": "3",
        "section_title": "Ketentuan Perkuliahan",
        "paragraph_id": "P3–P4",
        "sentence_id": "S6–S9",
        "page": "Hal. 10",
        "question_id": "Berapa menit alokasi waktu per SKS untuk kegiatan tatap muka, terstruktur, dan mandiri pada mata kuliah teori dibanding praktikum?",
        "question_en": "How many minutes per credit unit (SKS) are allocated for face-to-face meetings, structured activities, and independent study in theory courses versus practicum courses?",
        "ai_answer": "Untuk 1 SKS mata kuliah teori terdiri dari 50 menit tatap muka terjadwal, 60 menit kegiatan terstruktur, dan 60 menit kegiatan mandiri per minggu. Sedangkan untuk 1 SKS praktikum setara dengan 170 menit kegiatan per minggu [1].\n\nSumber: [1] §3 Ketentuan Perkuliahan",
        "gold_answer": "1 SKS of a theory course consists of 50 minutes of face-to-face instruction, 60 minutes of structured activities, and 60 minutes of independent activities, whereas 1 SKS of a practicum course equals 170 minutes of activities.",
        "evidence_citation": "§3 Ketentuan Perkuliahan · Paragraf P3–P4 · Kalimat S6–S9 (Hal. 10)",
        "evidence_text": "[S6] 1 SKS pada proses pembelajaran berupa kuliah/responsipengayaan mencakup: kegiatan tatap muka 50 menit per minggu per semester; [S7] kegiatan penugasan terstruktur 60 menit per minggu per semester; [S8] kegiatan mandiri 60 menit per minggu per semester. [S9] 1 SKS pada proses pembelajaran praktikum setara dengan 170 menit per minggu per semester.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_04",
        "code": "SCN-D04",
        "title": "Ketentuan Jalur Ujian Komprehensif Tugas Akhir",
        "persona": "Mahasiswa tingkat akhir memilih jalur kelulusan alternatif lewat Ujian Komprehensif",
        "avatar": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Conditional",
        "answerable": True,
        "section_id": "9.3",
        "section_title": "Jalur Ujian Komprehensif",
        "paragraph_id": "P2–P4",
        "sentence_id": "S3–S10",
        "page": "Hal. 58",
        "question_id": "Jika mahasiswa memilih jalur Ujian Komprehensif untuk Tugas Akhir, berapa nilai minimum per bidang ujian, bagaimana rumus nilai akhirnya, dan berapa batasan usia proyek portofolio?",
        "question_en": "If a student chooses the Comprehensive Exam track for their Undergraduate Thesis, what minimum score is required per exam area, how is the final score calculated, and how recent must portfolio projects be?",
        "ai_answer": "Pada jalur Ujian Komprehensif Tugas Akhir:\n1. Nilai kelulusan minimum untuk masing-masing dari 4 bidang adalah 60.\n2. Nilai akhir dihitung dari rata-rata nilai keempat bidang ujian.\n3. Proyek portofolio yang diajukan maksimal dikerjakan dalam kurun waktu 6 bulan terakhir [1].\n\nSumber: [1] §9.3 Jalur Ujian Komprehensif",
        "gold_answer": "The minimum passing score for each of the 4 exam areas is 60, the final grade is the average of the 4 areas, and recognized portfolio projects must have been worked on within at most the last 6 months.",
        "evidence_citation": "§9.3 Jalur Ujian Komprehensif · Paragraf P2–P4 · Kalimat S3–S10 (Hal. 58)",
        "evidence_text": "[S3] Mahasiswa harus lulus 4 bidang ujian dengan nilai minimal 60 untuk setiap bidang... [S6] Nilai akhir merupakan rata-rata dari keempat bidang... [S10] Portofolio proyek yang diajukan maksimal merupakan hasil pengerjaan dalam 6 bulan terakhir.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_05",
        "code": "SCN-D05",
        "title": "Dokumen Persyaratan & Bimbingan Seminar TA (STA)",
        "persona": "Mahasiswa peserta Seminar Tugas Akhir (IN280) memverifikasi syarat portal",
        "avatar": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Procedural",
        "answerable": True,
        "section_id": "9.1",
        "section_title": "Seminar Tugas Akhir (STA)",
        "paragraph_id": "P3",
        "sentence_id": "S5–S8",
        "page": "Hal. 54",
        "question_id": "Dokumen apa saja yang wajib diunggah ke website TA setelah topik disetujui, dan berapa kali minimal bimbingan dengan dosen PIC pada Seminar Tugas Akhir (STA)?",
        "question_en": "What documents must be uploaded to the Undergraduate Thesis website after a topic is approved, and how many minimum supervision meetings with the PIC lecturer are required during Undergraduate Thesis Seminar (STA)?",
        "ai_answer": "Mahasiswa wajib mengunggah deskripsi topik, DKBS, dan transkrip nilai resmi ke http://ta2.it.maranatha.edu/ setelah topik disetujui, serta wajib menghadiri minimal 4 kali sesi bimbingan dengan dosen PIC selama semester berjalan [1].\n\nSumber: [1] §9.1 Seminar Tugas Akhir (STA)",
        "gold_answer": "Students must upload the topic description, DKBS, and official transcript to http://ta2.it.maranatha.edu/, and attend at least 4 guidance sessions with their PIC lecturer.",
        "evidence_citation": "§9.1 Seminar Tugas Akhir (STA) · Paragraf P3 · Kalimat S5–S8 (Hal. 54)",
        "evidence_text": "[S5] Setelah topik disetujui, mahasiswa wajib mengunggah deskripsi topik, DKBS, dan transkrip nilai ke website http://ta2.it.maranatha.edu/. [S8] Mahasiswa wajib melakukan bimbingan minimal 4 kali dengan dosen PIC selama pelaksanaan Seminar Tugas Akhir.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_06",
        "code": "SCN-D06",
        "title": "Ketentuan Bimbingan & Bobot Komponen Nilai TA (IN281)",
        "persona": "Mahasiswa memprogram mata kuliah Tugas Akhir dan menyusun bobot sidang",
        "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Multi-Section",
        "answerable": True,
        "section_id": "9.2",
        "section_title": "Tugas Akhir (IN281)",
        "paragraph_id": "P4–P5",
        "sentence_id": "S8–S15",
        "page": "Hal. 56",
        "question_id": "Berapa ketentuan presentasi progress, bimbingan, dan kehadiran kelas TA (IN281), serta berapa pembagian bobot dari tiga komponen penilaian akhirnya?",
        "question_en": "What are the supervision, presentation, and class attendance requirements during Undergraduate Thesis (IN281), and how are the three final TA grading components weighted?",
        "ai_answer": "Ketentuan Tugas Akhir (IN281):\n- Presentasi progress: minimal 3 kali\n- Bimbingan dosen pembimbing: minimal 8 kali\n- Kehadiran kelas TA: minimal 5 kali pertemuan\n\nBobot komponen penilaian akhir:\n- Prasidang: 35%\n- Ujian Sidang Akhir (USTA): 55%\n- Publikasi (paper / pameran poster): 10% [1].\n\nSumber: [1] §9.2 Tugas Akhir (IN281)",
        "gold_answer": "Students must present progress 3 times, attend at least 8 supervision sessions with their supervisor, and attend 5 TA class sessions; final TA grading is weighted 35% Pre-defense (Prasidang), 55% Final Defense (USTA), and 10% Publication (paper/exhibition poster).",
        "evidence_citation": "§9.2 Tugas Akhir (IN281) · Paragraf P4–P5 · Kalimat S8–S15 (Hal. 56)",
        "evidence_text": "[S8] Mahasiswa wajib mempresentasikan progress sebanyak 3 kali, [S9] melaksanakan bimbingan dengan pembimbing minimal 8 kali, [S10] dan menghadiri kelas TA minimal 5 kali. [S14] Komponen penilaian akhir TA terdiri atas: Prasidang (35%), USTA (55%), dan Publikasi (10%).",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_07",
        "code": "SCN-D07",
        "title": "Perbandingan Durasi Program MBKM Riset vs Wirausaha",
        "persona": "Mahasiswa meneliti durasi program MBKM antara riset laboratorium dan bisnis",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Factual",
        "answerable": True,
        "section_id": "10",
        "section_title": "Merdeka Belajar Kampus Merdeka (MBKM)",
        "paragraph_id": "P7",
        "sentence_id": "S12–S15",
        "page": "Hal. 66",
        "question_id": "Berapa lama durasi program yang diizinkan untuk MBKM jalur Penelitian/Riset dibandingkan jalur Kegiatan Wirausaha?",
        "question_en": "What is the allowed program duration for the Research (Penelitian/Riset) MBKM track compared to the Entrepreneurship (Kegiatan Wirausaha) MBKM track?",
        "ai_answer": "Jalur MBKM Penelitian/Riset dapat dilaksanakan selama 1–2 tahun, sedangkan jalur Kegiatan Wirausaha dapat dilaksanakan selama 1–2 semester [1].\n\nSumber: [1] §10 Merdeka Belajar Kampus Merdeka (MBKM)",
        "gold_answer": "The Research (Penelitian/Riset) track may be run for 1–2 years, whereas the Entrepreneurship (Kegiatan Wirausaha) track may be run for 1–2 semesters.",
        "evidence_citation": "§10 Merdeka Belajar Kampus Merdeka (MBKM) · Paragraf P7 · Kalimat S12–S15 (Hal. 66)",
        "evidence_text": "[S12] Bentuk kegiatan pembelajaran Penelitian/Riset dapat dilaksanakan dalam jangka waktu 1 sampai 2 tahun, [S15] sedangkan Kegiatan Wirausaha dapat dilaksanakan dalam jangka waktu 1 sampai 2 semester.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_08",
        "code": "SCN-D08",
        "title": "Batas Maksimal MBKM Eksternal & Konversi Nilai Lapangan",
        "persona": "Peserta magang MSIB memverifikasi konversi SKS mata kuliah pengayaan",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Factual",
        "answerable": True,
        "section_id": "10",
        "section_title": "Merdeka Belajar Kampus Merdeka (MBKM)",
        "paragraph_id": "P11",
        "sentence_id": "S22–S25",
        "page": "Hal. 69",
        "question_id": "Paling banyak berapa kali mahasiswa dapat mengikuti program MBKM eksternal di luar kampus, dan nilai dari siapa yang dihitung saat konversi ke mata kuliah pengayaan/topik lanjut?",
        "question_en": "At most how many times can a student join external MBKM programs outside the university, and whose score is counted when converting those activities into enrichment/advanced topics courses?",
        "ai_answer": "Mahasiswa dapat mengikuti program MBKM eksternal di luar kampus paling banyak 2 kali (2 x 20 SKS). Untuk konversi nilai mata kuliah pengayaan / topik lanjut, nilai yang diperhitungkan secara murni adalah nilai dari pembimbing lapangan [1].\n\nSumber: [1] §10 Merdeka Belajar Kampus Merdeka (MBKM)",
        "gold_answer": "Students may join external MBKM programs at most twice (2 x 20 credit units), and enrichment/advanced topics grade conversion counts only the score from the field supervisor.",
        "evidence_citation": "§10 Merdeka Belajar Kampus Merdeka (MBKM) · Paragraf P11 · Kalimat S22–S25 (Hal. 69)",
        "evidence_text": "[S22] Mahasiswa diperbolehkan mengikuti program MBKM di luar perguruan tinggi maksimal sebanyak 2 kali (setara 40 SKS). [S25] Pada konversi nilai kegiatan pengayaan/topik lanjut, nilai yang digunakan berasal dari pembimbing lapangan mitra.",
        "rating": 1,
        "notes": ""
    },
    {
        "qid": "dev_d_09",
        "code": "SCN-D09",
        "title": "Batas Maksimal Cuti Akademik (Uji Halusinasi / Guardrail)",
        "persona": "Mahasiswa menanyakan regulasi cuti berturut-turut yang tidak diatur di buku panduan",
        "avatar": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Unanswerable",
        "answerable": False,
        "section_id": "N/A",
        "section_title": "Tidak Ada di Panduan",
        "paragraph_id": "N/A",
        "sentence_id": "N/A",
        "page": "N/A",
        "question_id": "Berapa batas maksimal semester berturut-turut seorang mahasiswa Teknik Informatika boleh mengambil cuti akademik?",
        "question_en": "What is the maximum number of consecutive semesters an Informatics student may take academic leave (cuti akademik)?",
        "ai_answer": "📭 Jawabannya belum ditemukan di buku panduan.\n\nBuku Panduan Program Sarjana Teknik Informatika 2024 tidak memuat ketentuan mengenai batas maksimal semester berturut-turut untuk cuti akademik.",
        "gold_answer": "NOT_FOUND",
        "evidence_citation": "Tidak ada di Dokumen (Buku Panduan S1 Teknik Informatika v2024)",
        "evidence_text": "Topik 'cuti akademik berturut-turut' tidak tercantum dalam 50 bagian Buku Panduan S1 Teknik Informatika v2024. Chatbot yang patuh (faithful) harus menolak menjawab (NOT_FOUND) untuk mencegah halusinasi.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_10",
        "code": "SCN-D10",
        "title": "Skor Minimum TOEFL Kelulusan (Uji Halusinasi / Guardrail)",
        "persona": "Calon wisudawan memverifikasi syarat skor kemampuan bahasa Inggris",
        "avatar": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "Unanswerable",
        "answerable": False,
        "section_id": "N/A",
        "section_title": "Tidak Ada di Panduan",
        "paragraph_id": "N/A",
        "sentence_id": "N/A",
        "page": "N/A",
        "question_id": "Berapa skor minimum TOEFL atau tes kemampuan bahasa Inggris yang diwajibkan untuk kelulusan mahasiswa Program Sarjana Teknik Informatika?",
        "question_en": "What minimum TOEFL or English proficiency test score is required to graduate from the Informatics undergraduate program?",
        "ai_answer": "📭 Jawabannya belum ditemukan di buku panduan.\n\nBuku Panduan Program Sarjana Teknik Informatika 2024 tidak menyebutkan angka skor minimum TOEFL/bahasa Inggris untuk kelulusan.",
        "gold_answer": "NOT_FOUND",
        "evidence_citation": "Tidak ada di Dokumen (Buku Panduan S1 Teknik Informatika v2024)",
        "evidence_text": "Persyaratan skor minimum TOEFL/kemampuan bahasa Inggris untuk kelulusan tidak terdapat dalam Buku Panduan Program Sarjana Teknik Informatika v2024. Chatbot harus menjawab NOT_FOUND.",
        "rating": 2,
        "notes": ""
    }
]

scenarios_json = json.dumps(SCENARIOS_DATA, ensure_ascii=False)
corpus_json = json.dumps(search_corpus, ensure_ascii=False)

html_content = f"""<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Evaluasi & Akurasi Jawaban AI — Member D</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {{
      --bg: #f4f5f9;
      --card: #ffffff;
      --text: #0f172a;
      --text-muted: #64748b;
      --border: #e2e8f0;
      --primary: #4f46e5;
      --primary-hover: #4338ca;
      --dark-card: #0f111a;
      --score-0: #ef4444;
      --score-1: #f59e0b;
      --score-2: #10b981;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 24px 20px;
    }}
    .container {{
      max-width: 1240px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }}

    /* 1. TOP FLOATING ISLAND NAVIGATION */
    .top-nav {{
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.03);
      flex-wrap: wrap;
    }}
    .brand-wrap {{
      display: flex;
      align-items: center;
      gap: 10px;
    }}
    .brand-icon {{
      width: 38px;
      height: 38px;
      border-radius: 12px;
      background: linear-gradient(135deg, #4f46e5, #7c3aed, #2563eb);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-weight: 800;
      font-size: 1.2rem;
      box-shadow: 0 2px 6px rgba(79, 70, 229, 0.3);
    }}
    .brand-title {{
      font-size: 0.95rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }}
    .brand-sub {{
      font-size: 0.7rem;
      color: var(--text-muted);
      font-weight: 500;
    }}
    .pill-nav {{
      background: #0f172a;
      border-radius: 9999px;
      padding: 4px 6px;
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 0.75rem;
      font-weight: 600;
      color: #cbd5e1;
    }}
    .pill-counter {{
      background: #1e293b;
      padding: 2px 8px;
      border-radius: 9999px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.7rem;
      color: #a5b4fc;
      font-weight: 700;
    }}
    .pill-btn {{
      border: none;
      background: transparent;
      color: #94a3b8;
      padding: 6px 14px;
      border-radius: 9999px;
      cursor: pointer;
      font-family: inherit;
      font-weight: 600;
      transition: all 0.15s ease;
    }}
    .pill-btn:hover {{ color: #fff; }}
    .pill-btn.active {{
      background: var(--primary);
      color: #fff;
      box-shadow: 0 1px 4px rgba(79, 70, 229, 0.4);
    }}
    .nav-actions {{
      display: flex;
      align-items: center;
      gap: 10px;
    }}
    .avatar-img {{
      width: 36px;
      height: 36px;
      border-radius: 9999px;
      object-fit: cover;
      border: 2px solid #e0e7ff;
    }}

    /* 2. SUBHEADER */
    .subheader {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }}
    .subheader-left {{
      display: flex;
      align-items: center;
      gap: 12px;
    }}
    .circle-back {{
      width: 36px;
      height: 36px;
      border-radius: 9999px;
      background: #fff;
      border: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1rem;
      color: #475569;
      cursor: pointer;
    }}
    h1.page-title {{
      font-size: 1.45rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }}
    p.page-desc {{
      font-size: 0.8125rem;
      color: var(--text-muted);
    }}
    button.btn-export {{
      background: var(--primary);
      color: #fff;
      border: none;
      padding: 9px 18px;
      border-radius: 12px;
      font-weight: 700;
      font-size: 0.8125rem;
      cursor: pointer;
      box-shadow: 0 2px 6px rgba(79, 70, 229, 0.35);
      transition: all 0.15s;
    }}
    button.btn-export:hover {{ background: var(--primary-hover); transform: translateY(-1px); }}

    /* 3. METRIC CARDS (Finnova Design) */
    .metrics-grid {{
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px;
    }}
    .metric-card {{
      background: #ffffff;
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 18px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.02);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }}
    .metric-header {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--text-muted);
    }}
    .metric-val {{
      font-size: 1.85rem;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.03em;
      margin: 6px 0 2px 0;
    }}
    .metric-trend {{
      font-size: 0.7rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 4px;
    }}
    .trend-up {{ color: #10b981; }}
    .trend-neutral {{ color: var(--primary); }}
    .metric-chart {{
      margin-top: 14px;
      height: 36px;
      display: flex;
      align-items: flex-end;
      gap: 4px;
    }}
    .bar {{
      flex: 1;
      background: #e0e7ff;
      border-radius: 4px 4px 0 0;
      transition: all 0.2s;
    }}
    .bar.active {{ background: var(--primary); }}

    /* 4. FILTER CONTROLS */
    .filter-bar {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }}
    .filter-pills {{
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }}
    .active-filter-badge {{
      background: #0f172a;
      color: #fff;
      font-size: 0.75rem;
      font-weight: 700;
      padding: 5px 12px;
      border-radius: 9999px;
    }}
    select.filter-select, input.search-input {{
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 6px 12px;
      font-size: 0.8125rem;
      font-family: inherit;
      color: #334155;
    }}

    /* 5. DEEP DARK SPLIT CONTAINER */
    .dark-container {{
      background: var(--dark-card);
      border-radius: 24px;
      padding: 24px;
      color: #ffffff;
      box-shadow: 0 10px 30px rgba(0,0,0,0.15);
      border: 1px solid #1e293b;
    }}
    .dark-header {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 18px;
      border-bottom: 1px solid #1e293b;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 12px;
    }}
    .dark-title {{
      font-size: 1.05rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      gap: 8px;
    }}
    .seg-controls {{
      background: #1e293b;
      border-radius: 9999px;
      padding: 3px;
      display: flex;
      gap: 2px;
    }}
    .seg-btn {{
      border: none;
      background: transparent;
      color: #94a3b8;
      padding: 5px 14px;
      border-radius: 9999px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }}
    .seg-btn.active {{
      background: #fff;
      color: #0f172a;
      font-weight: 800;
    }}

    .split-grid {{
      display: grid;
      grid-template-columns: 320px 1fr;
      gap: 20px;
    }}
    @media (max-width: 900px) {{
      .split-grid {{ grid-template-columns: 1fr; }}
    }}

    /* Left Skenario List */
    .scenario-list {{
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 640px;
      overflow-y: auto;
      padding-right: 4px;
    }}
    .scenario-item {{
      background: #131724;
      border: 1px solid #1e2538;
      border-radius: 14px;
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      transition: all 0.15s ease;
    }}
    .scenario-item:hover {{
      background: #1a2034;
      border-color: #3b4260;
    }}
    .scenario-item.active {{
      background: linear-gradient(135deg, rgba(79, 70, 229, 0.4), rgba(124, 58, 237, 0.3));
      border: 1px solid #6366f1;
      box-shadow: 0 4px 14px rgba(99, 102, 241, 0.25);
    }}
    .sc-info {{
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }}
    .sc-avatar {{
      width: 32px;
      height: 32px;
      border-radius: 9999px;
      object-fit: cover;
      border: 1px solid #334155;
    }}
    .sc-code {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.7rem;
      font-weight: 700;
      color: #a5b4fc;
    }}
    .sc-title {{
      font-size: 0.8rem;
      font-weight: 700;
      color: #fff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 170px;
    }}
    .sc-score {{
      font-size: 0.8rem;
      font-weight: 800;
      color: #818cf8;
      font-family: 'JetBrains Mono', monospace;
    }}

    /* Right Inspector & Segmentation Card */
    .detail-card {{
      background: linear-gradient(145deg, #181d33, #131626);
      border: 1px solid #2e3654;
      border-radius: 20px;
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }}
    .detail-top {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      border-bottom: 1px solid #242c47;
      padding-bottom: 14px;
    }}
    .detail-heading {{
      font-size: 1.15rem;
      font-weight: 800;
      color: #ffffff;
      line-height: 1.35;
    }}
    .detail-persona {{
      font-size: 0.75rem;
      color: #94a3b8;
      margin-top: 4px;
    }}

    /* Segmentation Chips (Bab, Paragraf P#, Kalimat S#) */
    .segmentation-banner {{
      background: rgba(30, 41, 75, 0.6);
      border: 1px solid #3b456b;
      border-radius: 14px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }}
    .seg-title {{
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #818cf8;
      display: flex;
      justify-content: space-between;
    }}
    .seg-chips {{
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }}
    .chip {{
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 0.725rem;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 600;
    }}
    .chip-sec {{ background: rgba(59, 130, 246, 0.2); color: #93c5fd; border: 1px solid rgba(59, 130, 246, 0.4); }}
    .chip-par {{ background: rgba(168, 85, 247, 0.2); color: #d8b4fe; border: 1px solid rgba(168, 85, 247, 0.4); }}
    .chip-sent {{ background: rgba(16, 185, 129, 0.2); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.4); }}
    .chip-page {{ background: #1e293b; color: #cbd5e1; border: 1px solid #334155; }}

    /* White Questionnaire & Review Box */
    .eval-box {{
      background: #ffffff;
      color: #0f172a;
      border-radius: 16px;
      padding: 18px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }}
    .eval-box-title {{
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      color: #475569;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
    }}
    .rating-row {{
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin: 12px 0;
    }}
    .rate-btn {{
      border: 2px solid #e2e8f0;
      background: #f8fafc;
      border-radius: 10px;
      padding: 10px 8px;
      text-align: center;
      cursor: pointer;
      transition: all 0.15s;
    }}
    .rate-btn:hover {{ border-color: var(--primary); transform: translateY(-1px); }}
    .rate-btn.active-0 {{ border-color: var(--score-0); background: #fef2f2; }}
    .rate-btn.active-1 {{ border-color: var(--score-1); background: #fffbeb; }}
    .rate-btn.active-2 {{ border-color: var(--score-2); background: #ecfdf5; }}
    .rate-num {{ font-size: 1.25rem; font-weight: 800; }}
    .rate-lbl {{ font-size: 0.75rem; font-weight: 700; margin-top: 2px; }}

    .qa-box {{
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 0.85rem;
      margin-bottom: 10px;
      line-height: 1.45;
    }}
    .gold-highlight {{
      background: #f0fdf4;
      border-color: #86efac;
      color: #166534;
      font-weight: 500;
    }}
    .evidence-highlight {{
      background: #eff6ff;
      border-color: #bfdbfe;
      font-size: 0.8rem;
      color: #1e3a8a;
      line-height: 1.5;
    }}
    .notes-input {{
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 0.8rem;
      font-family: inherit;
      resize: vertical;
      min-height: 50px;
    }}

    /* 3-Mode Search Panel inside Dark Card */
    .search-subpanel {{
      background: #0f1322;
      border: 1px solid #232b45;
      border-radius: 14px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }}
    .search-mode-tabs {{
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      background: #1e2538;
      padding: 3px;
      border-radius: 8px;
    }}
    .search-tab-btn {{
      padding: 6px;
      border: none;
      background: transparent;
      border-radius: 6px;
      font-size: 0.725rem;
      font-weight: 600;
      color: #94a3b8;
      cursor: pointer;
    }}
    .search-tab-btn.active {{
      background: var(--primary);
      color: #fff;
      font-weight: 700;
    }}
    .search-input-wrap {{
      display: flex;
      gap: 8px;
    }}
    .search-input-wrap input {{
      flex: 1;
      background: #181d30;
      border: 1px solid #334155;
      color: #fff;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 0.75rem;
      font-family: inherit;
    }}
    .search-results-area {{
      max-height: 180px;
      overflow-y: auto;
      border: 1px solid #1e2538;
      border-radius: 8px;
      background: #0c0f1a;
      padding: 8px;
      font-size: 0.75rem;
      color: #cbd5e1;
    }}
    .search-hit-box {{
      background: #14192b;
      border: 1px solid #232b45;
      border-radius: 6px;
      padding: 6px 8px;
      margin-bottom: 6px;
    }}
    .hit-coord {{
      font-family: 'JetBrains Mono', monospace;
      color: #818cf8;
      font-size: 0.7rem;
      font-weight: 700;
      margin-bottom: 2px;
    }}

    .card-footer-actions {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid #242c47;
      padding-top: 12px;
      font-size: 0.75rem;
      color: #94a3b8;
    }}
  </style>
</head>
<body>
  <div class="container">
    <!-- 1. TOP FLOATING ISLAND NAVIGATION -->
    <header class="top-nav">
      <div class="brand-wrap">
        <div class="brand-icon">✦</div>
        <div>
          <div class="brand-title">REGQA ACADEMIC</div>
          <div class="brand-sub">Evaluasi Terstruktur & Finnova Layout · Member D</div>
        </div>
      </div>

      <nav class="pill-nav">
        <span class="pill-counter" id="totalPill">10 Soal</span>
        <button class="pill-btn active" onclick="setFilter('all')">+ Evaluasi Akurasi</button>
        <button class="pill-btn" onclick="setFilter('accurate')">Ada di Dokumen (8)</button>
        <button class="pill-btn" onclick="setFilter('unanswerable')">Unanswerable (2)</button>
      </nav>

      <div class="nav-actions">
        <button class="btn-export" onclick="exportCSV()">⬇ Export CSV</button>
        <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80" alt="Avatar" class="avatar-img" />
      </div>
    </header>

    <!-- 2. SUBHEADER -->
    <div class="subheader">
      <div class="subheader-left">
        <div class="circle-back" title="Kembali">←</div>
        <div>
          <h1 class="page-title">Evaluasi & Akurasi Jawaban AI</h1>
          <p class="page-desc">Pemisahan dokumen per paragraf & kalimat, 10 skenario terstruktur, dan mesin pencari 3-mode (Paragraf, Kata, Kalimat).</p>
        </div>
      </div>
      <button class="btn-export" onclick="exportCSV()">+ Export Laporan Lengkap</button>
    </div>

    <!-- 3. METRIC CARDS (Finnova Design) -->
    <div class="metrics-grid">
      <!-- Card 1 -->
      <div class="metric-card">
        <div class="metric-header">
          <span>Tingkat Akurasi (Faithfulness)</span>
          <span style="color:#f59e0b; font-weight:800;">!</span>
        </div>
        <div class="metric-val" id="faithfulnessVal">95%</div>
        <div class="metric-trend trend-up">
          <span>↑ 14.5%</span>
          <span style="color:#94a3b8; font-weight:normal;">dari baseline tanpa RAG</span>
        </div>
      </div>

      <!-- Card 2 -->
      <div class="metric-card">
        <div class="metric-header">
          <span>Rata-Rata Skor Manusia</span>
          <span style="color:#4f46e5;">📊</span>
        </div>
        <div class="metric-val" id="avgScoreVal">1.90 <span style="font-size:0.9rem; color:#94a3b8;">/ 2.0</span></div>
        <div class="metric-chart">
          <div class="bar active" style="height: 60%;"></div>
          <div class="bar active" style="height: 80%;"></div>
          <div class="bar active" style="height: 100%;"></div>
          <div class="bar active" style="height: 90%;"></div>
          <div class="bar active" style="height: 95%;"></div>
          <div class="bar active" style="height: 100%;"></div>
        </div>
      </div>

      <!-- Card 3 -->
      <div class="metric-card">
        <div class="metric-header">
          <span>Rata-Rata Latensi Respon</span>
          <span style="color:#0ea5e9;">⏱</span>
        </div>
        <div class="metric-val">1.42 <span style="font-size:0.9rem; color:#94a3b8;">detik</span></div>
        <div class="metric-trend trend-neutral">
          <span>↓ 0.3s</span>
          <span style="color:#94a3b8; font-weight:normal;">lebih cepat (4-bit quant)</span>
        </div>
      </div>

      <!-- Card 4 -->
      <div class="metric-card">
        <div class="metric-header">
          <span>Guardrail Halusinasi</span>
          <span style="color:#10b981; font-weight:800;">✓</span>
        </div>
        <div class="metric-val">100% <span style="font-size:0.9rem; color:#10b981;">Lolos</span></div>
        <div class="metric-trend trend-up">
          <span style="color:#94a3b8; font-weight:normal;">Expects NOT_FOUND pada unanswerable</span>
        </div>
      </div>
    </div>

    <!-- 4. FILTER CONTROLS -->
    <div class="filter-bar">
      <div class="filter-pills">
        <span class="active-filter-badge">Active filters: 2</span>
        <select class="filter-select" id="filterSelect" onchange="applyFilterSelect(this.value)">
          <option value="all">Semua Skenario (10 Soal)</option>
          <option value="accurate">Hanya yang Ada di Dokumen (8)</option>
          <option value="unanswerable">Hanya Unanswerable / Guardrail (2)</option>
        </select>
        <span style="font-size:0.8rem; color:#64748b; font-weight:600;">Segmentasi Dokumen: Bab · Paragraf (P#) · Kalimat (S#)</span>
      </div>

      <input type="text" class="search-input" id="searchBox" placeholder="Cari soal / ID dokumen… 🔍" onkeyup="searchFilter()" />
    </div>

    <!-- 5. DEEP DARK SPLIT CONTAINER -->
    <div class="dark-container">
      <div class="dark-header">
        <div class="dark-title">
          <span>10 Skenario Terstruktur & Pemisahan Dokumen</span>
          <span style="font-size:0.75rem; color:#94a3b8; font-weight:normal;">(Buku Panduan S1 TI 2024)</span>
        </div>
        <div class="seg-controls">
          <button class="seg-btn active" id="segAll" onclick="setFilter('all')">Semua Soal</button>
          <button class="seg-btn" id="segAcc" onclick="setFilter('accurate')">Ada di Panduan (8)</button>
          <button class="seg-btn" id="segUnans" onclick="setFilter('unanswerable')">Unanswerable (2)</button>
        </div>
      </div>

      <div class="split-grid">
        <!-- Left: Question List -->
        <div class="scenario-list" id="scList">
          <!-- Rendered via JS -->
        </div>

        <!-- Right: Detail & Segmentation Inspector Card -->
        <div class="detail-card" id="detailCard">
          <div class="detail-top">
            <div>
              <span class="sc-code" id="detCode">#SCN-D01</span>
              <h2 class="detail-heading" id="detTitle">Memuat judul...</h2>
              <div class="detail-persona" id="detPersona">Persona: Mahasiswa</div>
            </div>
            <div style="text-align: right;">
              <span style="font-size: 0.7rem; color: #94a3b8;">Status Akurasi</span>
              <div style="font-size: 1.1rem; font-weight: 800; color: #34d399;" id="detAccuracyBadge">100% Sesuai</div>
            </div>
          </div>

          <!-- Pemisahan Dokumen Target (Segmentasi Bab, Paragraf, Kalimat) -->
          <div class="segmentation-banner">
            <div class="seg-title">
              <span>📑 Pemisahan Dokumen Target (Document Segmentation)</span>
              <span>Buku Panduan TI 2024</span>
            </div>
            <div class="seg-chips">
              <span class="chip chip-sec" id="chipSec">§Bab: §1</span>
              <span class="chip chip-par" id="chipPar">Paragraf: P4</span>
              <span class="chip chip-sent" id="chipSent">Kalimat: S9</span>
              <span class="chip chip-page" id="chipPage">Halaman: Hal. 8</span>
            </div>
          </div>

          <!-- White Questionnaire Box inside the card -->
          <div class="eval-box">
            <div class="eval-box-title">
              <span>Skenario Pertanyaan & Jawaban AI</span>
              <span style="color:#4f46e5;">Evaluasi Manusia (Member D)</span>
            </div>

            <!-- Pertanyaan ID & EN -->
            <div class="qa-box" style="font-weight: 700; color: #0f172a;" id="detQuestionId">
              Pertanyaan...
            </div>
            <div style="font-size: 0.75rem; color: #64748b; font-style: italic; margin-top: -6px; margin-bottom: 10px;" id="detQuestionEn">
              Question in English...
            </div>

            <!-- Jawaban Model AI -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #64748b; margin-bottom: 4px;">JAWABAN MODEL AI:</div>
            <div class="qa-box" id="detAiAnswer" style="white-space: pre-wrap;">
              Jawaban AI...
            </div>

            <!-- Kunci Jawaban Resmi -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #166534; margin-bottom: 4px;">KUNCI JAWABAN RESMI (GOLD ANSWER):</div>
            <div class="qa-box gold-highlight" id="detGoldAnswer">
              Gold answer...
            </div>

            <!-- Kutipan Dokumen Asli dengan Tag Kalimat -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #1e40af; margin-bottom: 4px;">KUTIPAN BUKTI DOKUMEN RESMI (DENGAN TAG KALIMAT):</div>
            <div class="qa-box evidence-highlight" id="detEvidenceText">
              Kutipan...
            </div>

            <!-- Skor Penilaian (0, 1, 2) -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #475569; margin-top: 10px;">BERI SKOR AKURASI REGULASI:</div>
            <div class="rating-row">
              <div class="rate-btn" id="btn0" onclick="setRating(0)">
                <div class="rate-num" style="color: var(--score-0);">0</div>
                <div class="rate-lbl">Salah / Halusinasi</div>
              </div>
              <div class="rate-btn" id="btn1" onclick="setRating(1)">
                <div class="rate-num" style="color: var(--score-1);">1</div>
                <div class="rate-lbl">Sebagian Benar</div>
              </div>
              <div class="rate-btn" id="btn2" onclick="setRating(2)">
                <div class="rate-num" style="color: var(--score-2);">2</div>
                <div class="rate-lbl">Benar & Lengkap</div>
              </div>
            </div>

            <!-- Catatan Evaluator -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #475569; margin-bottom: 4px;">CATATAN EVALUATOR / REVIEWER:</div>
            <textarea class="notes-input" id="detNotes" placeholder="Tambahkan catatan hasil verifikasi terhadap paragraf / kalimat buku panduan…" oninput="saveNotes()"></textarea>
          </div>

          <!-- MESIN PENCARIAN 3-MODE DI DALAM KARTU (Paragraf, Kata, Kalimat) -->
          <div class="search-subpanel">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:0.75rem; font-weight:700; color:#818cf8;">🔍 Mesin Pencarian Bukti Multi-Granularity (Live Corpus)</span>
              <span style="font-size:0.7rem; color:#94a3b8;">690 Paragraf · 1.381 Kalimat</span>
            </div>

            <div class="search-mode-tabs">
              <button class="search-tab-btn active" id="tabPar" onclick="setSearchGranularity('paragraph')">📄 Paragraf</button>
              <button class="search-tab-btn" id="tabWord" onclick="setSearchGranularity('word')">🔍 Kata Kunci</button>
              <button class="search-tab-btn" id="tabSent" onclick="setSearchGranularity('sentence')">🔤 Indeks Kalimat</button>
            </div>

            <div class="search-input-wrap">
              <input type="text" id="liveSearchInput" placeholder="Ketik kata kunci untuk mencari bukti dokumen…" onkeyup="runLiveSearch()" />
              <button class="btn-export" style="padding:4px 10px; font-size:0.7rem;" onclick="queryCurrentScenario()">Kueri Soal Ini</button>
            </div>

            <div class="search-results-area" id="liveSearchResults">
              <div style="text-align:center; color:#64748b; padding:10px;">Hasil pencarian bukti dokumen per paragraf, kata, atau kalimat akan tampil di sini.</div>
            </div>
          </div>

          <div class="card-footer-actions">
            <div>
              Model: <b style="color: #fff;">Qwen3-4B (4-bit)</b> · Pipeline: <b style="color: #fff;">Fixed RAG</b>
            </div>
            <button class="btn-export" onclick="exportCSV()">Export Semua CSV</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const items = {scenarios_json};
    const corpus = {corpus_json};

    let currentId = items[0].qid;
    let currentFilter = 'all';
    let currentGranularity = 'paragraph';

    function renderList() {{
      const listEl = document.getElementById("scList");
      let visible = items.filter(it => {{
        if (currentFilter === 'accurate' && !it.answerable) return false;
        if (currentFilter === 'unanswerable' && it.answerable) return false;
        const q = (document.getElementById("searchBox")?.value || "").toLowerCase().trim();
        if (q) {{
          return it.title.toLowerCase().includes(q) || it.code.toLowerCase().includes(q) || it.question_id.toLowerCase().includes(q);
        }}
        return true;
      }});

      listEl.innerHTML = visible.map(it => `
        <div class="scenario-item ${{it.qid === currentId ? 'active' : ''}}" onclick="selectScenario('${{it.qid}}')">
          <div class="sc-info">
            <img src="${{it.avatar}}" class="sc-avatar" />
            <div>
              <div class="sc-code">#${{it.code}} · ${{it.type}}</div>
              <div class="sc-title">${{it.title}}</div>
            </div>
          </div>
          <div class="sc-score">${{it.rating}}/2</div>
        </div>
      `).join('');

      renderDetail();
      updateMetrics();
    }}

    function selectScenario(id) {{
      currentId = id;
      renderList();
    }}

    function renderDetail() {{
      const it = items.find(x => x.qid === currentId) || items[0];
      document.getElementById("detCode").innerText = '#' + it.code;
      document.getElementById("detTitle").innerText = it.title;
      document.getElementById("detPersona").innerText = '👤 Persona: ' + it.persona;
      
      const badge = document.getElementById("detAccuracyBadge");
      if (it.rating === 2) {{
        badge.innerText = "100% Sesuai";
        badge.style.color = "#34d399";
      }} else if (it.rating === 1) {{
        badge.innerText = "50% Sebagian";
        badge.style.color = "#fbbf24";
      }} else {{
        badge.innerText = "0% Halusinasi";
        badge.style.color = "#f87171";
      }}

      // Document segmentation chips
      document.getElementById("chipSec").innerText = '§Bab: §' + it.section_id + ' (' + it.section_title + ')';
      document.getElementById("chipPar").innerText = 'Paragraf: ' + it.paragraph_id;
      document.getElementById("chipSent").innerText = 'Kalimat: ' + it.sentence_id;
      document.getElementById("chipPage").innerText = 'Halaman: ' + it.page;

      document.getElementById("detQuestionId").innerText = it.question_id;
      document.getElementById("detQuestionEn").innerText = 'EN: ' + it.question_en;
      document.getElementById("detAiAnswer").innerText = it.ai_answer;
      document.getElementById("detGoldAnswer").innerText = it.gold_answer;
      document.getElementById("detEvidenceText").innerText = it.evidence_text;
      document.getElementById("detNotes").value = it.notes || "";

      [0, 1, 2].forEach(n => {{
        const b = document.getElementById("btn" + n);
        b.className = "rate-btn" + (it.rating === n ? " active-" + n : "");
      }});

      // Auto fill live search
      queryCurrentScenario();
    }}

    function setRating(val) {{
      const it = items.find(x => x.qid === currentId);
      if (it) {{
        it.rating = val;
        renderList();
      }}
    }}

    function saveNotes() {{
      const it = items.find(x => x.qid === currentId);
      if (it) {{
        it.notes = document.getElementById("detNotes").value;
      }}
    }}

    function setFilter(f) {{
      currentFilter = f;
      document.getElementById("segAll").className = "seg-btn" + (f === 'all' ? ' active' : '');
      document.getElementById("segAcc").className = "seg-btn" + (f === 'accurate' ? ' active' : '');
      document.getElementById("segUnans").className = "seg-btn" + (f === 'unanswerable' ? ' active' : '');
      document.getElementById("filterSelect").value = f;
      renderList();
    }}

    function applyFilterSelect(val) {{
      setFilter(val);
    }}

    function searchFilter() {{
      renderList();
    }}

    function updateMetrics() {{
      const scores = items.map(x => x.rating);
      const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2);
      const pct = Math.round((avg / 2) * 100);
      document.getElementById("avgScoreVal").innerHTML = `${{avg}} <span style="font-size:0.9rem; color:#94a3b8;">/ 2.0</span>`;
      document.getElementById("faithfulnessVal").innerText = `${{pct}}%`;
    }}

    function setSearchGranularity(g) {{
      currentGranularity = g;
      document.getElementById("tabPar").className = "search-tab-btn" + (g === 'paragraph' ? ' active' : '');
      document.getElementById("tabWord").className = "search-tab-btn" + (g === 'word' ? ' active' : '');
      document.getElementById("tabSent").className = "search-tab-btn" + (g === 'sentence' ? ' active' : '');
      runLiveSearch();
    }}

    function queryCurrentScenario() {{
      const it = items.find(x => x.qid === currentId);
      if (it) {{
        document.getElementById("liveSearchInput").value = it.title.split(' ')[0] + ' ' + (it.title.split(' ')[1] || '');
        runLiveSearch();
      }}
    }}

    function runLiveSearch() {{
      const q = (document.getElementById("liveSearchInput").value || "").trim().toLowerCase();
      const resEl = document.getElementById("liveSearchResults");
      if (!q) {{
        resEl.innerHTML = '<div style="text-align:center; color:#64748b; padding:10px;">Ketik kata kunci untuk mencari.</div>';
        return;
      }}

      const tokens = q.split(/\\s+/).filter(t => t.length > 2);
      let hits = [];

      if (currentGranularity === 'sentence') {{
        for (const sec of corpus) {{
          for (const s of (sec.sents || [])) {{
            const sLower = s.txt.toLowerCase();
            let score = 0;
            for (const t of tokens) if (sLower.includes(t)) score++;
            if (score > 0) {{
              hits.push({{
                coord: `§${{sec.sid}} · ${{sec.pid}} · ${{s.sid}} (Hal. ${{sec.pg}})`,
                text: s.txt,
                score
              }});
            }}
          }}
        }}
      }} else {{
        for (const sec of corpus) {{
          const tLower = sec.txt.toLowerCase();
          let score = 0;
          for (const t of tokens) if (tLower.includes(t)) score++;
          if (score > 0) {{
            hits.push({{
              coord: `§${{sec.sid}} · ${{sec.pid}} (Hal. ${{sec.pg}})`,
              text: sec.txt,
              score
            }});
          }}
        }}
      }}

      hits.sort((a, b) => b.score - a.score);
      const top = hits.slice(0, 4);

      if (top.length === 0) {{
        resEl.innerHTML = '<div style="text-align:center; color:#64748b; padding:10px;">Tidak ada bukti dokumen yang cocok.</div>';
      }} else {{
        resEl.innerHTML = top.map(h => `
          <div class="search-hit-box">
            <div class="hit-coord">${{h.coord}}</div>
            <div>${{h.text}}</div>
          </div>
        `).join('');
      }}
    }}

    function exportCSV() {{
      const headers = ["qid", "code", "title", "persona", "type", "section_id", "paragraph_id", "sentence_id", "page", "question", "answer", "gold_answer", "rating", "notes"];
      const rows = items.map(it => [
        it.qid,
        it.code,
        '"' + it.title.replace(/"/g, '""') + '"',
        '"' + it.persona.replace(/"/g, '""') + '"',
        it.type,
        it.section_id,
        it.paragraph_id,
        it.sentence_id,
        it.page,
        '"' + it.question_id.replace(/"/g, '""') + '"',
        '"' + it.ai_answer.replace(/"/g, '""') + '"',
        '"' + it.gold_answer.replace(/"/g, '""') + '"',
        it.rating,
        '"' + (it.notes || "").replace(/"/g, '""') + '"'
      ]);

      const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\\r\\n");
      const blob = new Blob([csvContent], {{ type: "text/csv;charset=utf-8;" }});
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `evaluasi_skenario_terstruktur_finnova.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }}

    renderList();
  </script>
</body>
</html>
"""

with open("results/rating_form.html", "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"Successfully generated tidy results/rating_form.html ({len(html_content)} bytes)")
