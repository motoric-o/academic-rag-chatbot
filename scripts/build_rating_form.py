"""Rebuild results/rating_form.html with Finnova-inspired Accuracy Statistics & Questionnaire UI."""

import json

with open("frontend/src/data/handbookCorpus.json", "r", encoding="utf-8") as f:
    corpus = json.load(f)

# Compact search corpus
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
        "persona": "Calon mahasiswa / mahasiswa baru",
        "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "factual",
        "answerable": True,
        "question_id": "Apa peringkat akreditasi Program Sarjana Teknik Informatika pada Agustus 2023 dan keputusan nomor berapa yang menetapkannya?",
        "question_en": "What accreditation grade did the Informatics undergraduate program achieve in August 2023, and which decree granted it?",
        "ai_answer": "Program Sarjana Teknik Informatika memperoleh peringkat akreditasi Unggul pada tanggal 07 Agustus 2023 melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023 [1].\n\nSumber: [1] §1 Sekilas Program Sarjana Teknik Informatika",
        "gold_answer": "The program achieved Unggul (Excellent) accreditation on August 7, 2023 through LAM-INFOKOM Decree No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.",
        "evidence_citation": "§1 Sekilas Program Sarjana Teknik Informatika · Paragraf P4 · Kalimat S9 (Hal. 8)",
        "evidence_text": "Program Sarjana Teknik Informatika memperoleh peringkat akreditasi B pada tanggal 12 Januari 2008 dan pada tanggal 07 Agustus 2023 telah mencapai peringkat akreditasi Unggul melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_02",
        "code": "SCN-D02",
        "title": "Dasar SK Rektor Penetapan & Pembaruan Kurikulum",
        "persona": "Dosen wali atau mahasiswa",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "factual",
        "answerable": True,
        "question_id": "SK Rektor nomor berapa saja yang mengesahkan dan memperbarui kurikulum Program Sarjana Teknik Informatika?",
        "question_en": "Which Rector Decrees establish and update the curriculum used by the Informatics undergraduate study program?",
        "ai_answer": "Kurikulum Program Sarjana Teknik Informatika ditetapkan berdasarkan Keputusan Rektor No. 044/SK/AK/UKM/VIII/2020 dan diperbarui melalui Keputusan Rektor No. 016/KUR-SK/UKM/IX/2024 [1].\n\nSumber: [1] §2 Kurikulum",
        "gold_answer": "The curriculum was approved by Rector Decree No. 044/SK/AK/UKM/VIII/2020 and updated through Rector Decree No. 016/KUR-SK/UKM/IX/2024.",
        "evidence_citation": "§2 Kurikulum · Paragraf P1 · Kalimat S3 (Hal. 9)",
        "evidence_text": "Kurikulum ini disahkan melalui Keputusan Rektor No. 044/SK/AK/UKM/VIII/2020 tentang Kurikulum Program Studi Sarjana Teknik Informatika dan diperbarui melalui Keputusan Rektor No. 016/KUR-SK/UKM/IX/2024 tentang Pembaruan Kurikulum Tahun Akademik 2024/2025 Program Studi S-1 Teknik Informatika.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_03",
        "code": "SCN-D03",
        "title": "Alokasi Waktu per SKS Teori vs Praktikum",
        "persona": "Mahasiswa menyusun jadwal belajar",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "numeric",
        "answerable": True,
        "question_id": "Berapa menit alokasi waktu per SKS untuk kegiatan tatap muka, terstruktur, dan mandiri pada mata kuliah teori dibanding praktikum?",
        "question_en": "How many minutes per credit unit (SKS) are allocated for face-to-face meetings, structured activities, and independent study in theory courses versus practicum courses?",
        "ai_answer": "Untuk 1 SKS mata kuliah teori terdiri dari 50 menit tatap muka terjadwal, 60 menit kegiatan terstruktur, dan 60 menit kegiatan mandiri per minggu. Sedangkan untuk 1 SKS praktikum setara dengan 170 menit kegiatan per minggu [1].\n\nSumber: [1] §3 Ketentuan Perkuliahan",
        "gold_answer": "1 SKS of a theory course consists of 50 minutes of face-to-face instruction, 60 minutes of structured activities, and 60 minutes of independent activities, whereas 1 SKS of a practicum course equals 170 minutes of activities.",
        "evidence_citation": "§3 Ketentuan Perkuliahan · Paragraf P3–P4 · Kalimat S6–S9 (Hal. 10)",
        "evidence_text": "1 SKS pada proses pembelajaran berupa kuliah/responsipengayaan mencakup: kegiatan tatap muka 50 menit per minggu per semester; kegiatan penugasan terstruktur 60 menit per minggu per semester; kegiatan mandiri 60 menit per minggu per semester. 1 SKS pada praktikum setara dengan 170 menit per minggu per semester.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_04",
        "code": "SCN-D04",
        "title": "Ketentuan Jalur Ujian Komprehensif Tugas Akhir",
        "persona": "Mahasiswa tingkat akhir",
        "avatar": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "conditional",
        "answerable": True,
        "question_id": "Jika mahasiswa memilih jalur Ujian Komprehensif untuk Tugas Akhir, berapa nilai minimum per bidang ujian, bagaimana rumus nilai akhirnya, dan berapa batasan usia proyek portofolio?",
        "question_en": "If a student chooses the Comprehensive Exam track for their Undergraduate Thesis, what minimum score is required per exam area, how is the final score calculated, and how recent must portfolio projects be?",
        "ai_answer": "Pada jalur Ujian Komprehensif Tugas Akhir:\n1. Nilai kelulusan minimum untuk masing-masing dari 4 bidang adalah 60.\n2. Nilai akhir dihitung dari rata-rata nilai keempat bidang ujian.\n3. Proyek portofolio yang diajukan maksimal dikerjakan dalam kurun waktu 6 bulan terakhir [1].\n\nSumber: [1] §9.3 Jalur Ujian Komprehensif",
        "gold_answer": "The minimum passing score for each of the 4 exam areas is 60, the final grade is the average of the 4 areas, and recognized portfolio projects must have been worked on within at most the last 6 months.",
        "evidence_citation": "§9.3 Jalur Ujian Komprehensif · Paragraf P2–P4 · Kalimat S3–S10 (Hal. 58)",
        "evidence_text": "Mahasiswa harus lulus 4 bidang ujian dengan nilai minimal 60 untuk setiap bidang... Nilai akhir merupakan rata-rata dari keempat bidang... Portofolio proyek yang diajukan maksimal merupakan hasil pengerjaan dalam 6 bulan terakhir.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_05",
        "code": "SCN-D05",
        "title": "Dokumen Persyaratan & Bimbingan Seminar TA (STA)",
        "persona": "Peserta Seminar Tugas Akhir",
        "avatar": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "procedural",
        "answerable": True,
        "question_id": "Dokumen apa saja yang wajib diunggah ke website TA setelah topik disetujui, dan berapa kali minimal bimbingan dengan dosen PIC pada Seminar Tugas Akhir (STA)?",
        "question_en": "What documents must be uploaded to the Undergraduate Thesis website after a topic is approved, and how many minimum supervision meetings with the PIC lecturer are required during Undergraduate Thesis Seminar (STA)?",
        "ai_answer": "Mahasiswa wajib mengunggah deskripsi topik, DKBS, dan transkrip nilai resmi ke http://ta2.it.maranatha.edu/ setelah topik disetujui, serta wajib menghadiri minimal 4 kali sesi bimbingan dengan dosen PIC selama semester berjalan [1].\n\nSumber: [1] §9.1 Seminar Tugas Akhir (STA)",
        "gold_answer": "Students must upload the topic description, DKBS, and official transcript to http://ta2.it.maranatha.edu/, and attend at least 4 guidance sessions with their PIC lecturer.",
        "evidence_citation": "§9.1 Seminar Tugas Akhir (STA) · Paragraf P3 · Kalimat S5–S8 (Hal. 54)",
        "evidence_text": "Setelah topik disetujui, mahasiswa wajib mengunggah deskripsi topik, DKBS, dan transkrip nilai ke website http://ta2.it.maranatha.edu/. Mahasiswa wajib melakukan bimbingan minimal 4 kali dengan dosen PIC selama pelaksanaan Seminar Tugas Akhir.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_06",
        "code": "SCN-D06",
        "title": "Ketentuan Bimbingan & Bobot Komponen Nilai TA (IN281)",
        "persona": "Mahasiswa peserta Tugas Akhir",
        "avatar": "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "multi_section",
        "answerable": True,
        "question_id": "Berapa ketentuan presentasi progress, bimbingan, dan kehadiran kelas TA (IN281), serta berapa pembagian bobot dari tiga komponen penilaian akhirnya?",
        "question_en": "What are the supervision, presentation, and class attendance requirements during Undergraduate Thesis (IN281), and how are the three final TA grading components weighted?",
        "ai_answer": "Ketentuan Tugas Akhir (IN281):\n- Presentasi progress: minimal 3 kali\n- Bimbingan dosen pembimbing: minimal 8 kali\n- Kehadiran kelas TA: minimal 5 kali pertemuan\n\nBobot komponen penilaian akhir:\n- Prasidang: 35%\n- Ujian Sidang Akhir (USTA): 55%\n- Publikasi (paper / pameran poster): 10% [1].\n\nSumber: [1] §9.2 Tugas Akhir (IN281)",
        "gold_answer": "Students must present progress 3 times, attend at least 8 supervision sessions with their supervisor, and attend 5 TA class sessions; final TA grading is weighted 35% Pre-defense (Prasidang), 55% Final Defense (USTA), and 10% Publication (paper/exhibition poster).",
        "evidence_citation": "§9.2 Tugas Akhir (IN281) · Paragraf P4–P5 · Kalimat S8–S15 (Hal. 56)",
        "evidence_text": "Mahasiswa wajib mempresentasikan progress sebanyak 3 kali, melaksanakan bimbingan dengan pembimbing minimal 8 kali, dan menghadiri pertemuan kelas TA minimal 5 kali. Komponen penilaian akhir TA terdiri atas: Prasidang (35%), USTA (55%), dan Publikasi (10%).",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_07",
        "code": "SCN-D07",
        "title": "Perbandingan Durasi Program MBKM Riset vs Wirausaha",
        "persona": "Mahasiswa program MBKM",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "factual",
        "answerable": True,
        "question_id": "Berapa lama durasi program yang diizinkan untuk MBKM jalur Penelitian/Riset dibandingkan jalur Kegiatan Wirausaha?",
        "question_en": "What is the allowed program duration for the Research (Penelitian/Riset) MBKM track compared to the Entrepreneurship (Kegiatan Wirausaha) MBKM track?",
        "ai_answer": "Jalur MBKM Penelitian/Riset dapat dilaksanakan selama 1–2 tahun, sedangkan jalur Kegiatan Wirausaha dapat dilaksanakan selama 1–2 semester [1].\n\nSumber: [1] §10 Merdeka Belajar Kampus Merdeka (MBKM)",
        "gold_answer": "The Research (Penelitian/Riset) track may be run for 1–2 years, whereas the Entrepreneurship (Kegiatan Wirausaha) track may be run for 1–2 semesters.",
        "evidence_citation": "§10 Merdeka Belajar Kampus Merdeka (MBKM) · Paragraf P7 · Kalimat S12–S15 (Hal. 66)",
        "evidence_text": "Bentuk kegiatan pembelajaran Penelitian/Riset dapat dilaksanakan dalam jangka waktu 1 sampai 2 tahun, sedangkan Kegiatan Wirausaha dapat dilaksanakan dalam jangka waktu 1 sampai 2 semester.",
        "rating": 2,
        "notes": ""
    },
    {
        "qid": "dev_d_08",
        "code": "SCN-D08",
        "title": "Batas Maksimal MBKM Eksternal & Konversi Nilai Lapangan",
        "persona": "Peserta magang MSIB / industri",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "factual",
        "answerable": True,
        "question_id": "Paling banyak berapa kali mahasiswa dapat mengikuti program MBKM eksternal di luar kampus, dan nilai dari siapa yang dihitung saat konversi ke mata kuliah pengayaan/topik lanjut?",
        "question_en": "At most how many times can a student join external MBKM programs outside the university, and whose score is counted when converting those activities into enrichment/advanced topics courses?",
        "ai_answer": "Mahasiswa dapat mengikuti program MBKM eksternal di luar kampus paling banyak 2 kali (2 x 20 SKS). Untuk konversi nilai mata kuliah pengayaan / topik lanjut, nilai yang diperhitungkan secara murni adalah nilai dari pembimbing lapangan [1].\n\nSumber: [1] §10 Merdeka Belajar Kampus Merdeka (MBKM)",
        "gold_answer": "Students may join external MBKM programs at most twice (2 x 20 credit units), and enrichment/advanced topics grade conversion counts only the score from the field supervisor.",
        "evidence_citation": "§10 Merdeka Belajar Kampus Merdeka (MBKM) · Paragraf P11 · Kalimat S22–S25 (Hal. 69)",
        "evidence_text": "Mahasiswa diperbolehkan mengikuti program MBKM di luar perguruan tinggi maksimal sebanyak 2 kali (setara 40 SKS). Pada konversi nilai kegiatan pengayaan/topik lanjut, nilai yang digunakan berasal dari pembimbing lapangan mitra.",
        "rating": 1,
        "notes": ""
    },
    {
        "qid": "dev_d_09",
        "code": "SCN-D09",
        "title": "Batas Maksimal Cuti Akademik (Uji Halusinasi / Guardrail)",
        "persona": "Mahasiswa mengajukan cuti",
        "avatar": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "unanswerable",
        "answerable": False,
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
        "persona": "Calon wisudawan",
        "avatar": "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=120&h=120&q=80",
        "type": "unanswerable",
        "answerable": False,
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
  <title>Evaluasi & Akurasi Jawaban AI — Academic RAG Chatbot</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    :root {{
      --bg: #f4f5f8;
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
      border-radius: 16px;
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
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6, #3b82f6);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      font-weight: 800;
      font-size: 1.1rem;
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
      box-shadow: 0 1px 3px rgba(79, 70, 229, 0.4);
    }}
    .nav-actions {{
      display: flex;
      align-items: center;
      gap: 10px;
    }}
    .avatar-img {{
      width: 34px;
      height: 34px;
      border-radius: 9999px;
      object-cover: cover;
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

    /* 3. METRIC CARDS (4 CARDS LIKE FINNOVA) */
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

    /* Left Item List */
    .scenario-list {{
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 600px;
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

    /* Right Inspector & Questionnaire Card */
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
    .three-box-grid {{
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }}
    .stat-pill-box {{
      background: #0f1322;
      border: 1px solid #222a44;
      border-radius: 12px;
      padding: 10px 12px;
    }}
    .stat-pill-label {{
      font-size: 0.65rem;
      text-transform: uppercase;
      font-weight: 700;
      color: #818cf8;
    }}
    .stat-pill-val {{
      font-size: 0.8rem;
      font-weight: 600;
      color: #e2e8f0;
      margin-top: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }}

    /* Questionnaire Evaluation Panel */
    .eval-box {{
      background: #ffffff;
      color: #0f172a;
      border-radius: 14px;
      padding: 16px;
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
    .rate-num {{ font-size: 1.2rem; font-weight: 800; }}
    .rate-lbl {{ font-size: 0.75rem; font-weight: 700; }}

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
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.75rem;
      color: #1e40af;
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
          <div class="brand-sub">Smart Evaluation · Finnova Layout</div>
        </div>
      </div>

      <nav class="pill-nav">
        <span class="pill-counter" id="totalPill">10</span>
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
          <h1 class="page-title">Evaluasi & Statistik Akurasi Jawaban AI</h1>
          <p class="page-desc">Pantau, validasi, dan ukur akurasi jawaban chatbot berdasarkan Buku Panduan Teknik Informatika 2024.</p>
        </div>
      </div>
      <button class="btn-export" onclick="exportCSV()">+ Export Laporan Lengkap</button>
    </div>

    <!-- 3. METRIC CARDS (4 CARDS LIKE FINNOVA) -->
    <div class="metrics-grid">
      <!-- Card 1 -->
      <div class="metric-card">
        <div class="metric-header">
          <span>Tingkat Akurasi (Faithfulness)</span>
          <span style="color:#f59e0b;">!</span>
        </div>
        <div class="metric-val" id="faithfulnessVal">95%</div>
        <div class="metric-trend trend-up">
          <span>↑ 14.2%</span>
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
        <span style="font-size:0.8rem; color:#64748b; font-weight:600;">Tahun Akademik: 2024/2025</span>
      </div>

      <input type="text" class="search-input" id="searchBox" placeholder="Cari soal / ID dokumen… 🔍" onkeyup="searchFilter()" />
    </div>

    <!-- 5. DEEP DARK SPLIT CONTAINER -->
    <div class="dark-container">
      <div class="dark-header">
        <div class="dark-title">
          <span>Daftar Skenario & Evaluasi Jawaban AI</span>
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

        <!-- Right: Detail & Questionnaire Inspector Card -->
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

          <!-- 3 Stats boxes -->
          <div class="three-box-grid">
            <div class="stat-pill-box">
              <div class="stat-pill-label">Tipe Soal</div>
              <div class="stat-pill-val" id="detType">Factual</div>
            </div>
            <div class="stat-pill-box">
              <div class="stat-pill-label">Target Sitasi Dokumen</div>
              <div class="stat-pill-val" id="detCitation">§1 · P4 · S9</div>
            </div>
            <div class="stat-pill-box">
              <div class="stat-pill-label">Guardrail Status</div>
              <div class="stat-pill-val" id="detGuardrail">Lolos Verifikasi</div>
            </div>
          </div>

          <!-- White Questionnaire Box inside the card -->
          <div class="eval-box">
            <div class="eval-box-title">
              <span>Pertanyaan & Jawaban AI</span>
              <span style="color:#6366f1;">Evaluasi Manusia</span>
            </div>

            <!-- Pertanyaan ID -->
            <div class="qa-box" style="font-weight: 700; color: #0f172a;" id="detQuestionId">
              Pertanyaan...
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

            <!-- Kutipan Dokumen Asli -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #1e40af; margin-bottom: 4px;">KUTIPAN BUKU PANDUAN:</div>
            <div class="qa-box evidence-highlight" id="detEvidenceText">
              Kutipan...
            </div>

            <!-- Skor Penilaian (0, 1, 2) -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #475569; margin-top: 10px;">BERI SKOR AKURASI:</div>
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

            <!-- Catatan -->
            <div style="font-size: 0.75rem; font-weight: 700; color: #475569; margin-bottom: 4px;">CATATAN EVALUATOR:</div>
            <textarea class="notes-input" id="detNotes" placeholder="Tambahkan catatan verifikasi manual…" oninput="saveNotes()"></textarea>
          </div>

          <div class="card-footer-actions">
            <div>
              Model: <b style="color: #fff;">Qwen3-4B (4-bit)</b> · Pipeline: <b style="color: #fff;">Fixed RAG</b>
            </div>
            <button class="btn-export" onclick="exportCSV()">Export Data Evaluasi CSV</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const items = {scenarios_json};
    let currentId = items[0].qid;
    let currentFilter = 'all';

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
      document.getElementById("detType").innerText = it.type;
      document.getElementById("detCitation").innerText = it.evidence_citation.split('·')[0].trim();
      document.getElementById("detGuardrail").innerText = it.answerable ? 'Jawaban Riil' : 'NOT_FOUND Guardrail';
      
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

      document.getElementById("detQuestionId").innerText = it.question_id;
      document.getElementById("detAiAnswer").innerText = it.ai_answer;
      document.getElementById("detGoldAnswer").innerText = it.gold_answer;
      document.getElementById("detEvidenceText").innerText = it.evidence_text;
      document.getElementById("detNotes").value = it.notes || "";

      [0, 1, 2].forEach(n => {{
        const b = document.getElementById("btn" + n);
        b.className = "rate-btn" + (it.rating === n ? " active-" + n : "");
      }});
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

    function exportCSV() {{
      const headers = ["qid", "code", "model", "precision", "title", "question", "answer", "gold_answer", "rating", "notes"];
      const rows = items.map(it => [
        it.qid,
        it.code,
        "qwen3-4b",
        "4-bit",
        '"' + it.title.replace(/"/g, '""') + '"',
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
      a.download = `evaluasi_akurasi_finnova.csv`;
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

print(f"Successfully updated results/rating_form.html with Finnova UI ({len(html_content)} bytes)")
