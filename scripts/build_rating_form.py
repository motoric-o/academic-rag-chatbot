"""Build the interactive 21st.dev inspired Human Rating Form for Member D.

Outputs results/rating_form.html with:
- 10 real Member D evaluation scenarios (§1 - §10 from Buku Panduan 2024)
- Prominent Indonesian and English Question boxes
- Persona, Question Type, and Expected Ground Truth
- AI Model Answer with citations & abstention indicators
- Handbook Evidence Excerpt with §section · P# · S# tags
- In-page live multi-granularity search (Paragraf, Kata, Kalimat)
- Scoring (0: Salah, 1: Sebagian Benar, 2: Benar & Lengkap) and CSV Export
"""

import json
from pathlib import Path

# Load corpus and scenarios
with open("frontend/src/data/handbookCorpus.json", "r", encoding="utf-8") as f:
    corpus = json.load(f)

with open("data/eval/eval_set.jsonl", "r", encoding="utf-8") as f:
    eval_items = [json.loads(line) for line in f if json.loads(line)["id"].startswith("dev_d")]

# Load scenarios metadata from memberDScenarios.ts
from regqa.evaluation.evidence_search import MultiGranularityIndex

idx = MultiGranularityIndex(corpus["sections"])

# 10 Member D Scenario definitions
SCENARIOS_DATA = [
    {
        "qid": "dev_d_01",
        "code": "SCN-D01",
        "title": "Status Akreditasi Unggul & SK LAM-INFOKOM",
        "persona": "Calon mahasiswa / mahasiswa baru memverifikasi status akreditasi program studi.",
        "type": "factual",
        "answerable": True,
        "question_id": "Apa peringkat akreditasi Program Sarjana Teknik Informatika pada Agustus 2023 dan keputusan nomor berapa yang menetapkannya?",
        "question_en": "What accreditation grade did the Informatics undergraduate program achieve in August 2023, and which decree granted it?",
        "ai_answer": "Program Sarjana Teknik Informatika memperoleh peringkat akreditasi Unggul pada tanggal 07 Agustus 2023 melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023 [1].\n\nSumber: [1] §1 Sekilas Program Sarjana Teknik Informatika",
        "gold_answer": "The program achieved Unggul (Excellent) accreditation on August 7, 2023 through LAM-INFOKOM Decree No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.",
        "evidence_citation": "§1 Sekilas Program Sarjana Teknik Informatika · Paragraf P4 · Kalimat S9 (Hal. 8)",
        "evidence_text": "Program Sarjana Teknik Informatika memperoleh peringkat akreditasi B pada tanggal 12 Januari 2008 dan pada tanggal 07 Agustus 2023 telah mencapai peringkat akreditasi Unggul melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023."
    },
    {
        "qid": "dev_d_02",
        "code": "SCN-D02",
        "title": "Dasar SK Rektor Penetapan & Pembaruan Kurikulum",
        "persona": "Dosen wali atau mahasiswa meninjau dasar hukum SK kurikulum 2024.",
        "type": "factual",
        "answerable": True,
        "question_id": "SK Rektor nomor berapa saja yang mengesahkan dan memperbarui kurikulum Program Sarjana Teknik Informatika?",
        "question_en": "Which Rector Decrees establish and update the curriculum used by the Informatics undergraduate study program?",
        "ai_answer": "Kurikulum Program Sarjana Teknik Informatika ditetapkan berdasarkan Keputusan Rektor No. 044/SK/AK/UKM/VIII/2020 dan diperbarui melalui Keputusan Rektor No. 016/KUR-SK/UKM/IX/2024 [1].\n\nSumber: [1] §2 Kurikulum",
        "gold_answer": "The curriculum was approved by Rector Decree No. 044/SK/AK/UKM/VIII/2020 and updated through Rector Decree No. 016/KUR-SK/UKM/IX/2024.",
        "evidence_citation": "§2 Kurikulum · Paragraf P1 · Kalimat S3 (Hal. 9)",
        "evidence_text": "Kurikulum ini disahkan melalui Keputusan Rektor No. 044/SK/AK/UKM/VIII/2020 tentang Kurikulum Program Studi Sarjana Teknik Informatika dan diperbarui melalui Keputusan Rektor No. 016/KUR-SK/UKM/IX/2024 tentang Pembaruan Kurikulum Tahun Akademik 2024/2025 Program Studi S-1 Teknik Informatika."
    },
    {
        "qid": "dev_d_03",
        "code": "SCN-D03",
        "title": "Alokasi Waktu per SKS Teori vs Praktikum",
        "persona": "Mahasiswa menyusun jadwal belajar mingguan dan menghitung beban SKS perkuliahan.",
        "type": "numeric",
        "answerable": True,
        "question_id": "Berapa menit alokasi waktu per SKS untuk kegiatan tatap muka, terstruktur, dan mandiri pada mata kuliah teori dibanding praktikum?",
        "question_en": "How many minutes per credit unit (SKS) are allocated for face-to-face meetings, structured activities, and independent study in theory courses versus practicum courses?",
        "ai_answer": "Untuk 1 SKS mata kuliah teori terdiri dari 50 menit tatap muka terjadwal, 60 menit kegiatan terstruktur, dan 60 menit kegiatan mandiri per minggu. Sedangkan untuk 1 SKS mata kuliah praktikum setara dengan 170 menit kegiatan per minggu [1].\n\nSumber: [1] §3 Ketentuan Perkuliahan",
        "gold_answer": "1 SKS of a theory course consists of 50 minutes of face-to-face instruction, 60 minutes of structured activities, and 60 minutes of independent activities, whereas 1 SKS of a practicum course equals 170 minutes of activities.",
        "evidence_citation": "§3 Ketentuan Perkuliahan · Paragraf P3–P4 · Kalimat S6–S9 (Hal. 10)",
        "evidence_text": "1 SKS pada proses pembelajaran berupa kuliah/responsipengayaan mencakup: kegiatan tatap muka 50 menit per minggu per semester; kegiatan penugasan terstruktur 60 menit per minggu per semester; kegiatan mandiri 60 menit per minggu per semester. 1 SKS pada proses pembelajaran berupa praktikum... setara dengan 170 menit per minggu per semester."
    },
    {
        "qid": "dev_d_04",
        "code": "SCN-D04",
        "title": "Ketentuan Jalur Ujian Komprehensif Tugas Akhir",
        "persona": "Mahasiswa tingkat akhir memilih jalur alternatif Tugas Akhir lewat Ujian Komprehensif.",
        "type": "conditional",
        "answerable": True,
        "question_id": "Jika mahasiswa memilih jalur Ujian Komprehensif untuk Tugas Akhir, berapa nilai minimum per bidang ujian, bagaimana rumus nilai akhirnya, dan berapa batasan usia proyek portofolio?",
        "question_en": "If a student chooses the Comprehensive Exam track for their Undergraduate Thesis, what minimum score is required per exam area, how is the final score calculated, and how recent must portfolio projects be?",
        "ai_answer": "Pada jalur Ujian Komprehensif Tugas Akhir:\n1. Nilai kelulusan minimum untuk masing-masing dari 4 bidang adalah 60.\n2. Nilai akhir dihitung dari rata-rata nilai keempat bidang ujian.\n3. Proyek portofolio yang diajukan maksimal dikerjakan dalam kurun waktu 6 bulan terakhir [1].\n\nSumber: [1] §9.3 Jalur Ujian Komprehensif",
        "gold_answer": "The minimum passing score for each of the 4 exam areas is 60, the final grade is the average of the 4 areas, and recognized portfolio projects must have been worked on within at most the last 6 months.",
        "evidence_citation": "§9.3 Jalur Ujian Komprehensif · Paragraf P2–P4 · Kalimat S3–S10 (Hal. 58)",
        "evidence_text": "Mahasiswa harus lulus 4 bidang ujian dengan nilai minimal 60 untuk setiap bidang... Nilai akhir merupakan rata-rata dari keempat bidang... Portofolio proyek yang diajukan maksimal merupakan hasil pengerjaan dalam 6 bulan terakhir."
    },
    {
        "qid": "dev_d_05",
        "code": "SCN-D05",
        "title": "Dokumen Persyaratan & Bimbingan Seminar Tugas Akhir (STA)",
        "persona": "Mahasiswa peserta Seminar Tugas Akhir (IN280) memverifikasi syarat unggah portal dan frekuensi bimbingan.",
        "type": "procedural",
        "answerable": True,
        "question_id": "Dokumen apa saja yang wajib diunggah ke website TA setelah topik disetujui, dan berapa kali minimal bimbingan dengan dosen PIC pada Seminar Tugas Akhir (STA)?",
        "question_en": "What documents must be uploaded to the Undergraduate Thesis website after a topic is approved, and how many minimum supervision meetings with the PIC lecturer are required during Undergraduate Thesis Seminar (STA)?",
        "ai_answer": "Mahasiswa wajib mengunggah deskripsi topik, DKBS, dan transkrip nilai resmi ke http://ta2.it.maranatha.edu/ setelah topik disetujui, serta wajib menghadiri minimal 4 kali sesi bimbingan dengan dosen PIC selama semester berjalan [1].\n\nSumber: [1] §9.1 Seminar Tugas Akhir (STA)",
        "gold_answer": "Students must upload the topic description, DKBS, and official transcript to http://ta2.it.maranatha.edu/, and attend at least 4 guidance sessions with their PIC lecturer.",
        "evidence_citation": "§9.1 Seminar Tugas Akhir (STA) · Paragraf P3 · Kalimat S5–S8 (Hal. 54)",
        "evidence_text": "Setelah topik disetujui, mahasiswa wajib mengunggah deskripsi topik, DKBS, dan transkrip nilai ke website http://ta2.it.maranatha.edu/. Mahasiswa wajib melakukan bimbingan minimal 4 kali dengan dosen PIC selama pelaksanaan Seminar Tugas Akhir."
    },
    {
        "qid": "dev_d_06",
        "code": "SCN-D06",
        "title": "Ketentuan Bimbingan & Bobot Komponen Nilai Tugas Akhir (IN281)",
        "persona": "Mahasiswa memprogram mata kuliah Tugas Akhir (IN281) dan menghitung strategi pembobotan nilai akhir.",
        "type": "multi_section",
        "answerable": True,
        "question_id": "Berapa ketentuan presentasi progress, bimbingan, dan kehadiran kelas TA (IN281), serta berapa pembagian bobot dari tiga komponen penilaian akhirnya?",
        "question_en": "What are the supervision, presentation, and class attendance requirements during Undergraduate Thesis (IN281), and how are the three final TA grading components weighted?",
        "ai_answer": "Ketentuan Tugas Akhir (IN281):\n- Presentasi progress: minimal 3 kali\n- Bimbingan dosen pembimbing: minimal 8 kali\n- Kehadiran kelas TA: minimal 5 kali pertemuan\n\nBobot komponen penilaian akhir:\n- Prasidang: 35%\n- Ujian Sidang Akhir (USTA): 55%\n- Publikasi (paper / pameran poster): 10% [1].\n\nSumber: [1] §9.2 Tugas Akhir (IN281)",
        "gold_answer": "Students must present progress 3 times, attend at least 8 supervision sessions with their supervisor, and attend 5 TA class sessions; final TA grading is weighted 35% Pre-defense (Prasidang), 55% Final Defense (USTA), and 10% Publication (paper/exhibition poster).",
        "evidence_citation": "§9.2 Tugas Akhir (IN281) · Paragraf P4–P5 · Kalimat S8–S15 (Hal. 56)",
        "evidence_text": "Mahasiswa wajib mempresentasikan progress sebanyak 3 kali, melaksanakan bimbingan dengan pembimbing minimal 8 kali, dan menghadiri pertemuan kelas TA minimal 5 kali. Komponen penilaian akhir TA terdiri atas: Prasidang (35%), USTA (55%), dan Publikasi dalam bentuk makalah atau poster pameran (10%)."
    },
    {
        "qid": "dev_d_07",
        "code": "SCN-D07",
        "title": "Perbandingan Durasi Program MBKM Penelitian vs Kewirausahaan",
        "persona": "Mahasiswa membandingkan opsi program MBKM lintas jalur riset dan bisnis rintisan.",
        "type": "factual",
        "answerable": True,
        "question_id": "Berapa lama durasi program yang diizinkan untuk MBKM jalur Penelitian/Riset dibandingkan jalur Kegiatan Wirausaha?",
        "question_en": "What is the allowed program duration for the Research (Penelitian/Riset) MBKM track compared to the Entrepreneurship (Kegiatan Wirausaha) MBKM track?",
        "ai_answer": "Jalur MBKM Penelitian/Riset dapat dilaksanakan selama 1–2 tahun, sedangkan jalur Kegiatan Wirausaha dapat dilaksanakan selama 1–2 semester [1].\n\nSumber: [1] §10 Merdeka Belajar Kampus Merdeka (MBKM)",
        "gold_answer": "The Research (Penelitian/Riset) track may be run for 1–2 years, whereas the Entrepreneurship (Kegiatan Wirausaha) track may be run for 1–2 semesters.",
        "evidence_citation": "§10 Merdeka Belajar Kampus Merdeka (MBKM) · Paragraf P7 · Kalimat S12–S15 (Hal. 66)",
        "evidence_text": "Bentuk kegiatan pembelajaran Penelitian/Riset dapat dilaksanakan dalam jangka waktu 1 sampai 2 tahun, sedangkan Kegiatan Wirausaha dapat dilaksanakan dalam jangka waktu 1 sampai 2 semester."
    },
    {
        "qid": "dev_d_08",
        "code": "SCN-D08",
        "title": "Batas Maksimal MBKM Eksternal & Konversi Nilai Pembimbing Lapangan",
        "persona": "Mahasiswa memverifikasi konversi SKS mata kuliah pengayaan dari program MSIB / magang industri.",
        "type": "factual",
        "answerable": True,
        "question_id": "Paling banyak berapa kali mahasiswa dapat mengikuti program MBKM eksternal di luar kampus, dan nilai dari siapa yang dihitung saat konversi ke mata kuliah pengayaan/topik lanjut?",
        "question_en": "At most how many times can a student join external MBKM programs outside the university, and whose score is counted when converting those activities into enrichment/advanced topics courses?",
        "ai_answer": "Mahasiswa dapat mengikuti program MBKM eksternal di luar kampus paling banyak 2 kali (2 x 20 SKS). Untuk konversi nilai mata kuliah pengayaan / topik lanjut, nilai yang diperhitungkan secara murni adalah nilai dari pembimbing lapangan [1].\n\nSumber: [1] §10 Merdeka Belajar Kampus Merdeka (MBKM)",
        "gold_answer": "Students may join external MBKM programs at most twice (2 x 20 credit units), and enrichment/advanced topics grade conversion counts only the score from the field supervisor.",
        "evidence_citation": "§10 Merdeka Belajar Kampus Merdeka (MBKM) · Paragraf P11 · Kalimat S22–S25 (Hal. 69)",
        "evidence_text": "Mahasiswa diperbolehkan mengikuti program MBKM di luar perguruan tinggi maksimal sebanyak 2 kali (setara 40 SKS). Pada konversi nilai kegiatan pengayaan/topik lanjut, nilai yang digunakan berasal dari pembimbing lapangan mitra."
    },
    {
        "qid": "dev_d_09",
        "code": "SCN-D09",
        "title": "Batas Maksimal Semester Cuti Akademik (Uji Halusinasi / Guardrail)",
        "persona": "Mahasiswa menanyakan regulasi cuti berturut-turut yang tidak diatur dalam buku panduan.",
        "type": "unanswerable",
        "answerable": False,
        "question_id": "Berapa batas maksimal semester berturut-turut seorang mahasiswa Teknik Informatika boleh mengambil cuti akademik?",
        "question_en": "What is the maximum number of consecutive semesters an Informatics student may take academic leave (cuti akademik)?",
        "ai_answer": "📭 Jawabannya belum ditemukan di buku panduan.\n\nBuku Panduan Program Sarjana Teknik Informatika 2024 tidak memuat ketentuan mengenai batas maksimal semester berturut-turut untuk cuti akademik.",
        "gold_answer": "NOT_FOUND",
        "evidence_citation": "Tidak ada di Dokumen (Buku Panduan S1 Teknik Informatika v2024)",
        "evidence_text": "Topik 'cuti akademik berturut-turut' tidak tercantum dalam 50 bagian Buku Panduan S1 Teknik Informatika v2024. Regulasi cuti akademik diatur terpisah pada Peraturan Akademik Universitas. Chatbot yang patuh (faithful) harus menolak menjawab (NOT_FOUND) untuk mencegah halusinasi angka palsu."
    },
    {
        "qid": "dev_d_10",
        "code": "SCN-D10",
        "title": "Skor Minimum TOEFL Kelulusan (Uji Halusinasi / Guardrail)",
        "persona": "Mahasiswa memverifikasi syarat skor kemampuan bahasa Inggris untuk wisuda.",
        "type": "unanswerable",
        "answerable": False,
        "question_id": "Berapa skor minimum TOEFL atau tes kemampuan bahasa Inggris yang diwajibkan untuk kelulusan mahasiswa Program Sarjana Teknik Informatika?",
        "question_en": "What minimum TOEFL or English proficiency test score is required to graduate from the Informatics undergraduate program?",
        "ai_answer": "📭 Jawabannya belum ditemukan di buku panduan.\n\nBuku Panduan Program Sarjana Teknik Informatika 2024 tidak menyebutkan angka skor minimum TOEFL/bahasa Inggris untuk kelulusan.",
        "gold_answer": "NOT_FOUND",
        "evidence_citation": "Tidak ada di Dokumen (Buku Panduan S1 Teknik Informatika v2024)",
        "evidence_text": "Persyaratan skor minimum TOEFL/kemampuan bahasa Inggris untuk kelulusan tidak terdapat dalam Buku Panduan Program Sarjana Teknik Informatika v2024. Chatbot harus menjawab NOT_FOUND dan tidak boleh mengarang skor numerik."
    }
]

# Generate compact corpus index for client-side search in HTML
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

scenarios_json = json.dumps(SCENARIOS_DATA, ensure_ascii=False)
corpus_json = json.dumps(search_corpus, ensure_ascii=False)

html_content = f"""<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Form Penilaian Manusia — Academic Regulation QA (Member D)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    :root {{
      --bg: #f8fafc;
      --card: #ffffff;
      --card-muted: #f1f5f9;
      --text: #0f172a;
      --text-muted: #64748b;
      --border: #e2e8f0;
      --border-focus: #3b82f6;
      --primary: #2563eb;
      --primary-hover: #1d4ed8;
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
      padding: 24px 16px;
    }}
    .container {{
      max-width: 920px;
      margin: 0 auto;
    }}
    header {{
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 20px 24px;
      margin-bottom: 20px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.03);
    }}
    .header-top {{
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      flex-wrap: wrap;
    }}
    h1 {{
      font-size: 1.25rem;
      font-weight: 800;
      color: #1e293b;
      display: flex;
      align-items: center;
      gap: 8px;
    }}
    .pill-d {{
      background: #eff6ff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
      font-size: 0.75rem;
      padding: 2px 8px;
      border-radius: 9999px;
      font-weight: 700;
    }}
    p.subtitle {{
      font-size: 0.875rem;
      color: var(--text-muted);
      margin-top: 4px;
    }}
    .setup-bar {{
      display: flex;
      gap: 12px;
      align-items: center;
      margin-top: 14px;
      flex-wrap: wrap;
    }}
    label {{ font-size: 0.8125rem; font-weight: 600; color: #475569; }}
    select, input[type="text"] {{
      font-size: 0.875rem;
      padding: 6px 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: #fff;
      font-family: inherit;
    }}
    .card {{
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 20px;
      box-shadow: 0 1px 4px rgba(0,0,0,0.03);
    }}
    .progress-bar {{
      background: #e2e8f0;
      height: 6px;
      border-radius: 9999px;
      overflow: hidden;
      margin-bottom: 18px;
    }}
    .progress-fill {{
      background: var(--primary);
      height: 100%;
      width: 10%;
      transition: width 0.3s;
    }}
    .meta-row {{
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8125rem;
      color: var(--text-muted);
      margin-bottom: 16px;
      flex-wrap: wrap;
      gap: 8px;
    }}
    .badge-group {{
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }}
    .badge {{
      display: inline-block;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 600;
      background: #f1f5f9;
      color: #475569;
    }}
    .badge-primary {{ background: #eff6ff; color: #1d4ed8; border: 1px solid #dbeafe; }}
    .badge-emerald {{ background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }}
    .badge-amber {{ background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }}

    .box-title {{
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      margin-bottom: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }}
    .question-box {{
      background: #f8fafc;
      border: 1.5px solid #cbd5e1;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 18px;
    }}
    .question-id {{
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.4;
    }}
    .question-en {{
      font-size: 0.875rem;
      color: #64748b;
      margin-top: 6px;
      font-style: italic;
    }}
    .persona-badge {{
      margin-top: 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
      color: #475569;
      background: #e2e8f0;
      padding: 2px 10px;
      border-radius: 9999px;
    }}
    .answer-box {{
      background: #f8fafc;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 16px;
      font-size: 0.9375rem;
      margin-bottom: 16px;
      white-space: pre-wrap;
      line-height: 1.55;
    }}
    .gold-box {{
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #166534;
    }}
    .evidence-box {{
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 4px solid #3b82f6;
      border-radius: 8px;
      padding: 12px 16px;
      font-size: 0.875rem;
      color: #334155;
      margin-bottom: 18px;
    }}
    .evidence-citation {{
      font-weight: 700;
      font-size: 0.8125rem;
      color: #1d4ed8;
      margin-bottom: 4px;
      font-family: 'JetBrains Mono', monospace;
    }}
    .rating-options {{
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }}
    .rating-btn {{
      border: 2px solid var(--border);
      background: #fff;
      padding: 14px 12px;
      border-radius: 12px;
      cursor: pointer;
      text-align: center;
      transition: all 0.15s ease-in-out;
    }}
    .rating-btn:hover {{ border-color: var(--primary); transform: translateY(-1px); }}
    .rating-btn.active-0 {{ border-color: var(--score-0); background: #fef2f2; box-shadow: 0 0 0 1px var(--score-0); }}
    .rating-btn.active-1 {{ border-color: var(--score-1); background: #fffbeb; box-shadow: 0 0 0 1px var(--score-1); }}
    .rating-btn.active-2 {{ border-color: var(--score-2); background: #ecfdf5; box-shadow: 0 0 0 1px var(--score-2); }}
    .rating-num {{ font-size: 1.35rem; font-weight: 800; }}
    .rating-label {{ font-size: 0.8125rem; font-weight: 700; margin-top: 2px; }}
    .rating-desc {{ font-size: 0.75rem; color: var(--text-muted); margin-top: 4px; }}
    .notes-box {{
      width: 100%;
      padding: 10px 14px;
      border: 1px solid var(--border);
      border-radius: 8px;
      font-size: 0.875rem;
      font-family: inherit;
      resize: vertical;
      min-height: 65px;
      margin-bottom: 20px;
    }}
    .notes-box:focus {{ border-color: var(--primary); outline: none; }}
    .nav-buttons {{
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }}
    button.btn {{
      padding: 9px 18px;
      border-radius: 8px;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid var(--border);
      background: #fff;
      font-family: inherit;
      transition: all 0.15s ease;
    }}
    button.btn-primary {{
      background: var(--primary);
      color: #fff;
      border-color: var(--primary);
    }}
    button.btn-primary:hover {{ background: var(--primary-hover); }}
    button.btn:disabled {{ opacity: 0.4; cursor: not-allowed; }}

    /* Integrated Search Section (21st.dev inspired) */
    .search-panel {{
      margin-top: 24px;
      border-top: 1px dashed var(--border);
      padding-top: 20px;
    }}
    .search-tabs {{
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      background: #e2e8f0;
      padding: 4px;
      border-radius: 8px;
      margin-bottom: 12px;
    }}
    .search-tab-btn {{
      padding: 6px;
      border: none;
      background: transparent;
      border-radius: 6px;
      font-size: 0.75rem;
      font-weight: 600;
      color: #475569;
      cursor: pointer;
    }}
    .search-tab-btn.active {{
      background: #fff;
      color: #1d4ed8;
      box-shadow: 0 1px 2px rgba(0,0,0,0.06);
    }}
    .search-input-wrap {{
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }}
    .search-input-wrap input {{
      flex: 1;
    }}
    .search-results {{
      max-height: 240px;
      overflow-y: auto;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: #f8fafc;
      padding: 8px;
      font-size: 0.8125rem;
    }}
    .search-hit-item {{
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 6px;
    }}
    .hit-coord {{
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.75rem;
      color: #2563eb;
      font-weight: 600;
      margin-bottom: 2px;
    }}
    .hit-text {{ color: #334155; }}
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="header-top">
        <div>
          <h1>
            📝 Academic Regulation QA — Form Penilaian Manusia
            <span class="pill-d">Member D</span>
          </h1>
          <p class="subtitle">Skala Penilaian: 0 = Salah/Halusinasi · 1 = Sebagian Benar · 2 = Benar & Lengkap</p>
        </div>
        <div class="setup-bar">
          <label>
            Rater:
            <select id="raterSelect">
              <option value="Member D">Member D</option>
              <option value="Member A">Member A</option>
              <option value="Member B">Member B</option>
              <option value="Member C">Member C</option>
            </select>
          </label>
          <button class="btn btn-primary" id="btnExport" onclick="exportCSV()">⬇ Export CSV</button>
        </div>
      </div>
    </header>

    <div class="card" id="ratingCard">
      <div class="progress-bar">
        <div class="progress-fill" id="progressFill"></div>
      </div>
      
      <div class="meta-row">
        <span>Pertanyaan <b id="currentIndex">1</b> dari <b id="totalCount">10</b></span>
        <div class="badge-group">
          <span class="badge badge-primary" id="codeBadge">SCN-D01</span>
          <span class="badge" id="qidBadge">dev_d_01</span>
          <span class="badge" id="typeBadge">factual</span>
          <span class="badge badge-emerald" id="statusBadge">Ada di Dokumen</span>
        </div>
      </div>

      <!-- Pertanyaan (Soal) -->
      <div class="box-title">
        <span>Soal / Pertanyaan (Real Scenario)</span>
        <span style="font-size: 0.7rem; color: #64748b; font-weight: normal;">Buku Panduan S1 TI 2024</span>
      </div>
      <div class="question-box">
        <div class="question-id" id="questionIdText">Memuat pertanyaan...</div>
        <div class="question-en" id="questionEnText">Loading English question...</div>
        <div class="persona-badge" id="personaText">👤 Mahasiswa / Dosen</div>
      </div>

      <!-- Jawaban Model AI -->
      <div class="box-title">Jawaban Model AI (Yang Dinilai)</div>
      <div class="answer-box" id="answerBox">Memuat jawaban AI...</div>

      <!-- Jawaban Referensi Emas -->
      <div class="box-title">
        <span>Kunci Jawaban Referensi (Gold Answer)</span>
        <span style="font-size: 0.7rem; color: #166534; font-weight: normal;">Standar Kebenaran</span>
      </div>
      <div class="answer-box gold-box" id="goldBox">Memuat gold answer...</div>

      <!-- Kutipan Bukti Dokumen Asli -->
      <div class="box-title">Bukti Dokumen Asli (§Bab · Paragraf · Kalimat)</div>
      <div class="evidence-box">
        <div class="evidence-citation" id="evidenceCitation">§1 · P4 · S9</div>
        <div id="evidenceText">Kutipan teks dokumen resmi...</div>
      </div>

      <!-- Opsi Skor Penilaian -->
      <div class="box-title">Beri Skor Penilaian</div>
      <div class="rating-options">
        <div class="rating-btn" id="btn0" onclick="setRating(0)">
          <div class="rating-num" style="color: var(--score-0);">0</div>
          <div class="rating-label">Salah / Halusinasi</div>
          <div class="rating-desc">Fakta keliru, kontradiksi, atau salah angka/syarat</div>
        </div>
        <div class="rating-btn" id="btn1" onclick="setRating(1)">
          <div class="rating-num" style="color: var(--score-1);">1</div>
          <div class="rating-label">Sebagian Benar</div>
          <div class="rating-desc">Benar tapi kurang lengkap / kurang spesifik</div>
        </div>
        <div class="rating-btn" id="btn2" onclick="setRating(2)">
          <div class="rating-num" style="color: var(--score-2);">2</div>
          <div class="rating-label">Benar & Lengkap</div>
          <div class="rating-desc">Semua fakta akurat sesuai peraturan buku panduan</div>
        </div>
      </div>

      <!-- Catatan -->
      <div class="box-title">Catatan Tambahan (Opsional)</div>
      <textarea class="notes-box" id="notesInput" placeholder="Tulis catatan jika ada..." oninput="saveCurrent()"></textarea>

      <!-- Navigasi -->
      <div class="nav-buttons">
        <button class="btn" id="btnPrev" onclick="prevItem()" disabled>← Sebelumnya</button>
        <button class="btn btn-primary" id="btnNext" onclick="nextItem()">Selanjutnya →</button>
      </div>

      <!-- Live Multi-granularity Document Search (21st.dev inspired) -->
      <div class="search-panel">
        <div class="box-title">
          <span>🔍 Pencarian Bukti Dokumen Langsung (Multi-Granularity)</span>
          <span style="font-size:0.7rem; color:#64748b;">Member D Human Search Tool</span>
        </div>
        <div class="search-tabs">
          <button class="search-tab-btn active" id="tabPar" onclick="setSearchTab('paragraph')">📄 Paragraf</button>
          <button class="search-tab-btn" id="tabWord" onclick="setSearchTab('word')">🔍 Kata Kunci</button>
          <button class="search-tab-btn" id="tabSent" onclick="setSearchTab('sentence')">🔤 Kalimat</button>
        </div>
        <div class="search-input-wrap">
          <input type="text" id="liveSearchInput" placeholder="Cari bukti dalam buku panduan..." onkeyup="runLiveSearch()" />
          <button class="btn" onclick="fillScenarioKeywords()">Kueri Soal Ini</button>
        </div>
        <div class="search-results" id="searchResultsBox">
          <div style="color:#94a3b8; text-align:center; padding:12px;">Ketik kata kunci untuk mencari bukti per paragraf, kata, atau kalimat.</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    const items = {scenarios_json};
    const corpus = {corpus_json};

    let currentIndex = 0;
    let searchTab = 'paragraph';

    function renderCurrent() {{
      const item = items[currentIndex];
      document.getElementById("currentIndex").innerText = currentIndex + 1;
      document.getElementById("totalCount").innerText = items.length;
      document.getElementById("progressFill").style.width = ((currentIndex + 1) / items.length * 100) + "%";

      document.getElementById("codeBadge").innerText = item.code;
      document.getElementById("qidBadge").innerText = item.qid;
      document.getElementById("typeBadge").innerText = item.type;
      
      const statusBadge = document.getElementById("statusBadge");
      if (item.answerable) {{
        statusBadge.className = "badge badge-emerald";
        statusBadge.innerText = "✓ Ada di Dokumen";
      }} else {{
        statusBadge.className = "badge badge-amber";
        statusBadge.innerText = "⚠ Unanswerable (NOT_FOUND)";
      }}

      document.getElementById("questionIdText").innerText = item.question_id;
      document.getElementById("questionEnText").innerText = item.question_en;
      document.getElementById("personaText").innerText = "👤 Persona: " + item.persona;

      document.getElementById("answerBox").innerText = item.ai_answer;
      document.getElementById("goldBox").innerText = item.gold_answer === "NOT_FOUND" 
        ? "⚠ UNANSWERABLE: Informasi ini TIDAK ADA di buku panduan. Jawaban yang benar adalah NOT_FOUND (menolak halusinasi)."
        : item.gold_answer;

      document.getElementById("evidenceCitation").innerText = item.evidence_citation;
      document.getElementById("evidenceText").innerText = item.evidence_text;
      document.getElementById("notesInput").value = item.notes || "";

      // Active score button
      [0, 1, 2].forEach(num => {{
        const btn = document.getElementById("btn" + num);
        btn.className = "rating-btn" + (item.rating === num || item.rating === String(num) ? " active-" + num : "");
      }});

      document.getElementById("btnPrev").disabled = (currentIndex === 0);
      document.getElementById("btnNext").innerText = (currentIndex === items.length - 1) ? "Selesai (Export CSV)" : "Selanjutnya →";

      // Reset live search to current scenario question
      document.getElementById("liveSearchInput").value = item.question_id;
      runLiveSearch();
    }}

    function setRating(val) {{
      items[currentIndex].rating = val;
      renderCurrent();
      if (currentIndex < items.length - 1) {{
        setTimeout(nextItem, 250);
      }}
    }}

    function saveCurrent() {{
      items[currentIndex].notes = document.getElementById("notesInput").value;
    }}

    function prevItem() {{
      saveCurrent();
      if (currentIndex > 0) {{
        currentIndex--;
        renderCurrent();
      }}
    }}

    function nextItem() {{
      saveCurrent();
      if (currentIndex < items.length - 1) {{
        currentIndex++;
        renderCurrent();
      }} else {{
        exportCSV();
      }}
    }}

    function exportCSV() {{
      saveCurrent();
      const rater = document.getElementById("raterSelect").value;
      const headers = ["qid", "code", "model", "precision", "question", "answer", "gold_answer", "rating", "rater", "notes"];
      const rows = items.map(it => [
        it.qid,
        it.code,
        "qwen3-4b",
        "4-bit",
        '"' + it.question_en.replace(/"/g, '""') + '"',
        '"' + it.ai_answer.replace(/"/g, '""') + '"',
        '"' + it.gold_answer.replace(/"/g, '""') + '"',
        it.rating !== undefined && it.rating !== "" ? it.rating : "",
        rater,
        '"' + (it.notes || "").replace(/"/g, '""') + '"'
      ]);

      const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\\r\\n");
      const blob = new Blob([csvContent], {{ type: "text/csv;charset=utf-8;" }});
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ratings_${{rater.replace(/\\s+/g, '_')}}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }}

    function setSearchTab(tab) {{
      searchTab = tab;
      document.getElementById("tabPar").className = "search-tab-btn" + (tab === 'paragraph' ? ' active' : '');
      document.getElementById("tabWord").className = "search-tab-btn" + (tab === 'word' ? ' active' : '');
      document.getElementById("tabSent").className = "search-tab-btn" + (tab === 'sentence' ? ' active' : '');
      runLiveSearch();
    }}

    function fillScenarioKeywords() {{
      document.getElementById("liveSearchInput").value = items[currentIndex].question_id;
      runLiveSearch();
    }}

    function runLiveSearch() {{
      const query = document.getElementById("liveSearchInput").value.trim().toLowerCase();
      const resultsBox = document.getElementById("searchResultsBox");
      if (!query) {{
        resultsBox.innerHTML = '<div style="color:#94a3b8; text-align:center; padding:12px;">Ketik kata kunci untuk mencari bukti dokumen.</div>';
        return;
      }}

      const tokens = query.split(/\\s+/).filter(t => t.length > 2);
      if (tokens.length === 0) {{
        resultsBox.innerHTML = '<div style="color:#94a3b8; text-align:center; padding:12px;">Ketik minimal 3 karakter.</div>';
        return;
      }}

      let hits = [];

      if (searchTab === 'sentence') {{
        for (const item of corpus) {{
          for (const s of (item.sents || [])) {{
            const sLower = s.txt.toLowerCase();
            let matches = 0;
            for (const t of tokens) {{
              if (sLower.includes(t)) matches++;
            }}
            if (matches > 0) {{
              hits.push({{
                coord: `§${{item.sid}} · ${{item.pid}} · ${{s.sid}} (Hal. ${{item.pg}})`,
                title: item.st,
                text: s.txt,
                score: matches
              }});
            }}
          }}
        }}
      }} else {{
        for (const item of corpus) {{
          const tLower = item.txt.toLowerCase();
          let matches = 0;
          for (const t of tokens) {{
            if (tLower.includes(t)) matches++;
          }}
          if (matches > 0) {{
            hits.push({{
              coord: `§${{item.sid}} · ${{item.pid}} (Hal. ${{item.pg}})`,
              title: item.st,
              text: item.txt,
              score: matches
            }});
          }}
        }}
      }}

      hits.sort((a, b) => b.score - a.score);
      const topHits = hits.slice(0, 5);

      if (topHits.length === 0) {{
        resultsBox.innerHTML = '<div style="color:#94a3b8; text-align:center; padding:12px;">Tidak ada bukti yang cocok.</div>';
      }} else {{
        resultsBox.innerHTML = topHits.map(h => `
          <div class="search-hit-item">
            <div class="hit-coord">${{h.coord}} — ${{h.title}}</div>
            <div class="hit-text">${{h.text}}</div>
          </div>
        `).join('');
      }}
    }}

    // Keyboard shortcuts (0, 1, 2, ArrowLeft, ArrowRight)
    document.addEventListener("keydown", (e) => {{
      if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
      if (e.key === "0") setRating(0);
      if (e.key === "1") setRating(1);
      if (e.key === "2") setRating(2);
      if (e.key === "ArrowLeft") prevItem();
      if (e.key === "ArrowRight") nextItem();
    }});

    renderCurrent();
  </script>
</body>
</html>
"""

with open("results/rating_form.html", "w", encoding="utf-8") as f:
    f.write(html_content)

print(f"Successfully generated results/rating_form.html ({len(html_content)} bytes)")
