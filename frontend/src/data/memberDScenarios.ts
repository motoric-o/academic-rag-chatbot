/**
 * Structured 10 Question Scenarios for Member D (derived from
 * data/source_id/Buku-Panduan-S1-Teknik-Informatika-v2024.pdf).
 *
 * Owner: Member D.
 */

export type ScenarioType =
  | "factual"
  | "numeric"
  | "procedural"
  | "multi_section"
  | "conditional"
  | "unanswerable";

export type PreferredGranularity = "paragraph" | "word" | "sentence";

export interface DocumentEvidenceSpan {
  sectionId: string;
  sectionTitle: string;
  page: string;
  paragraphId: string;
  numberedItem: string | null;
  sentenceIds: string[];
  excerptId: string;
}

export interface MemberDScenario {
  id: string;
  scenarioCode: string;
  title: string;
  userPersona: string;
  type: ScenarioType;
  answerable: boolean;
  preferredSearchMode: PreferredGranularity;
  suggestedKeywords: string[];
  question: string;
  questionId: string;
  goldAnswer: string;
  keyFacts: string[][];
  evidence: DocumentEvidenceSpan[];
  expectedBehavior: string;
}

export const MEMBER_D_SCENARIOS: MemberDScenario[] = [
  {
    id: "dev_d_01",
    scenarioCode: "SCN-D01",
    title: "Status Akreditasi Unggul & SK LAM-INFOKOM",
    userPersona: "Calon mahasiswa / mahasiswa baru memverifikasi status akreditasi program studi.",
    type: "factual",
    answerable: true,
    preferredSearchMode: "word",
    suggestedKeywords: ["akreditasi", "Unggul", "LAM-INFOKOM", "069/SK"],
    question:
      "What accreditation grade did the Informatics undergraduate program achieve in August 2023, and which decree granted it?",
    questionId:
      "Apa peringkat akreditasi Program Sarjana Teknik Informatika pada Agustus 2023 dan keputusan nomor berapa yang menetapkannya?",
    goldAnswer:
      "The program achieved Unggul (Excellent) accreditation on August 7, 2023 through LAM-INFOKOM Decree No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.",
    keyFacts: [
      ["Unggul", "Excellent"],
      ["07 Agustus 2023", "August 7, 2023", "7 August 2023"],
      ["069/SK/LAM-INFOKOM/Ak/S/VIII/2023"],
    ],
    evidence: [
      {
        sectionId: "1",
        sectionTitle: "Sekilas Program Sarjana Teknik Informatika",
        page: "p.8",
        paragraphId: "P4",
        numberedItem: null,
        sentenceIds: ["S9"],
        excerptId:
          "Program Sarjana Teknik Informatika memperoleh peringkat akreditasi B pada tanggal 12 Januari 2008 dan pada tanggal 07 Agustus 2023 telah mencapai peringkat akreditasi Unggul melalui Keputusan LAM-INFOKOM No. 069/SK/LAM-INFOKOM/Ak/S/VIII/2023.",
      },
    ],
    expectedBehavior:
      "Menjawab peringkat Unggul (7 Agustus 2023) beserta nomor SK LAM-INFOKOM dengan sitasi §1.",
  },
  {
    id: "dev_d_02",
    scenarioCode: "SCN-D02",
    title: "Dasar SK Rektor Penetapan Kurikulum",
    userPersona: "Dosen wali atau mahasiswa meninjau dasar hukum SK kurikulum 2024.",
    type: "factual",
    answerable: true,
    preferredSearchMode: "sentence",
    suggestedKeywords: ["Rektor", "044/SK", "016/KUR-SK", "Kurikulum"],
    question:
      "Which Rector Decrees establish and update the curriculum used by the Informatics undergraduate study program?",
    questionId:
      "SK Rektor nomor berapa saja yang mengesahkan dan memperbarui kurikulum Program Sarjana Teknik Informatika?",
    goldAnswer:
      "The curriculum was approved by Rector Decree No. 044/SK/AK/UKM/VIII/2020 and updated through Rector Decree No. 016/KUR-SK/UKM/IX/2024.",
    keyFacts: [
      ["044/SK/AK/UKM/VIII/2020"],
      ["016/KUR-SK/UKM/IX/2024"],
    ],
    evidence: [
      {
        sectionId: "4.1",
        sectionTitle: "Program Pendidikan dan Kurikulum",
        page: "p.14",
        paragraphId: "P1",
        numberedItem: null,
        sentenceIds: ["S2"],
        excerptId:
          "Kurikulum yang digunakan pada Program Sarjana Teknik Informatika telah disetujui dan digunakan sebagai proses pembelajaran sesuai dengan Surat Keputusan Rektor Universitas Kristen Maranatha No. 044/SK/AK/UKM/VIII/2020 dan diperbaharui melalui Surat Keputusan Rektor Universitas Kristen Maranatha No. 016/KUR-SK/UKM/IX/2024.",
      },
    ],
    expectedBehavior:
      "Menyebutkan kedua nomor SK Rektor tahun 2020 dan 2024 secara persis dengan sitasi §4.1.",
  },
  {
    id: "dev_d_03",
    scenarioCode: "SCN-D03",
    title: "Rincian Menit 1 SKS Teori vs Praktikum",
    userPersona: "Mahasiswa memahami konversi beban belajar mingguan antara mata kuliah teori dan praktikum.",
    type: "numeric",
    answerable: true,
    preferredSearchMode: "sentence",
    suggestedKeywords: ["50 menit", "60 menit", "170 menit", "praktikum"],
    question:
      "How many minutes per credit unit (SKS) are allocated for face-to-face meetings, structured activities, and independent study in theory courses versus practicum courses?",
    questionId:
      "Berapa menit alokasi tatap muka, kegiatan terstruktur, dan kegiatan mandiri untuk 1 SKS teori dibandingkan 1 SKS praktikum?",
    goldAnswer:
      "1 SKS of a theory course consists of 50 minutes of face-to-face instruction, 60 minutes of structured activities, and 60 minutes of independent activities, whereas 1 SKS of a practicum course equals 170 minutes of activities.",
    keyFacts: [
      ["50 minutes", "50 menit"],
      ["60 minutes", "60 menit"],
      ["170 minutes", "170 menit"],
    ],
    evidence: [
      {
        sectionId: "4.2",
        sectionTitle: "Pembagian Mata Kuliah",
        page: "p.15",
        paragraphId: "P1",
        numberedItem: null,
        sentenceIds: ["S4", "S5"],
        excerptId:
          "1 SKS pada mata kuliah teori memiliki terdiri atas 50 menit tatap muka, 60 menit kegiatan terstruktur, dan 60 menit kegiatan mandiri. Sedangkan 1 SKS praktikum setara dengan 170 menit kegiatan.",
      },
    ],
    expectedBehavior:
      "Memerinci angka 50, 60, 60 menit untuk teori dan 170 menit untuk praktikum dengan sitasi §4.2.",
  },
  {
    id: "dev_d_04",
    scenarioCode: "SCN-D04",
    title: "Syarat Kelulusan & Portofolio TA Ujian Komprehensif",
    userPersona: "Mahasiswa tingkat akhir yang memilih jalur Tugas Akhir Ujian Komprehensif.",
    type: "conditional",
    answerable: true,
    preferredSearchMode: "paragraph",
    suggestedKeywords: ["Komprehensif", "minimal kelulusan", "60", "6 bulan"],
    question:
      "If a student chooses the Comprehensive Exam track for their Undergraduate Thesis, what minimum score is required per exam area, how is the final score calculated, and how recent must portfolio projects be?",
    questionId:
      "Jika mahasiswa memilih jalur TA Ujian Komprehensif, berapa nilai minimal tiap bidang, bagaimana perhitungan nilai akhirnya, dan berapa lama batas umur proyek portofolio yang diakui?",
    goldAnswer:
      "The minimum passing score for each of the 4 exam areas is 60, the final grade is the average of the 4 areas, and recognized portfolio projects must have been worked on within at most the last 6 months.",
    keyFacts: [
      ["60", "score of 60"],
      ["average", "rata-rata"],
      ["4 areas", "4 fields", "4 bidang"],
      ["6 months", "six months", "6 bulan"],
    ],
    evidence: [
      {
        sectionId: "9.3",
        sectionTitle: "Bentuk Tugas Akhir (TA)",
        page: "p.71",
        paragraphId: "P4",
        numberedItem: "6",
        sentenceIds: ["S6"],
        excerptId:
          "Nilai minimal kelulusan untuk masing-masing bidang TA Ujian Komprehensif adalah 60. Nilai akhir untuk mahasiswa yang mengambil TA Ujian Komprehensif dihitung berdasarkan rata-rata dari 4 bidang yang diujikan.",
      },
      {
        sectionId: "9.3",
        sectionTitle: "Bentuk Tugas Akhir (TA)",
        page: "p.71",
        paragraphId: "P5",
        numberedItem: "6",
        sentenceIds: ["S9"],
        excerptId:
          "Menunjukkan, menjelaskan, dan memodifikasi portofolio proyek (Proyek yang diakui maksimal dikerjakan dalam 6 bulan terakhir)",
      },
    ],
    expectedBehavior:
      "Menyebutkan batas lulus 60 per bidang, rata-rata 4 bidang, dan portofolio maksimal 6 bulan terakhir (§9.3).",
  },
  {
    id: "dev_d_05",
    scenarioCode: "SCN-D05",
    title: "Upload Dokumen STA & Minimal Bimbingan PIC",
    userPersona: "Mahasiswa semester 7/8 mempersiapkan pendaftaran Seminar Tugas Akhir (STA).",
    type: "procedural",
    answerable: true,
    preferredSearchMode: "paragraph",
    suggestedKeywords: ["ta2.it.maranatha.edu", "DKBS", "PIC", "empat kali"],
    question:
      "What documents must be uploaded to the Undergraduate Thesis website after a topic is approved, and how many minimum supervision meetings with the PIC lecturer are required during Undergraduate Thesis Seminar (STA)?",
    questionId:
      "Dokumen apa yang harus diupload ke website Tugas Akhir setelah disetujui dosen pengusul, dan minimal berapa kali bimbingan dengan dosen PIC selama STA?",
    goldAnswer:
      "Students must upload the topic description, DKBS, and official transcript to http://ta2.it.maranatha.edu/, and attend at least 4 guidance sessions with their PIC lecturer.",
    keyFacts: [
      ["ta2.it.maranatha.edu"],
      ["topic description", "deskripsi topik"],
      ["DKBS"],
      ["transcript", "Transkrip Nilai"],
      ["4", "four", "empat kali"],
    ],
    evidence: [
      {
        sectionId: "9.4",
        sectionTitle: "Prosedur Pengambilan STA dan/ atau TA",
        page: "p.71",
        paragraphId: "P1",
        numberedItem: "1",
        sentenceIds: ["S4"],
        excerptId:
          "Mahasiswa yang sudah disetujui oleh dosen pengusul dapat mengupload dokumen-dokumen (deskripsi topik, DKBS, dan Transkrip Nilai) yang dibutuhkan di website Tugas Akhir (http://ta2.it.maranatha.edu/).",
      },
      {
        sectionId: "9.4",
        sectionTitle: "Prosedur Pengambilan STA dan/ atau TA",
        page: "p.72",
        paragraphId: "P3",
        numberedItem: "2",
        sentenceIds: ["S7"],
        excerptId:
          "Mahasiswa wajib menghadap dosen PIC minimal empat kali dan wajib melaporkan kemajuan proses diskusi/ bimbingan kepada koordinator TA pada jadwal kelas STA...",
      },
    ],
    expectedBehavior:
      "Menyebutkan 3 dokumen (deskripsi topik, DKBS, Transkrip Nilai), URL ta2.it.maranatha.edu, dan minimal 4 kali bimbingan PIC (§9.4).",
  },
  {
    id: "dev_d_06",
    scenarioCode: "SCN-D06",
    title: "Kewajiban Bimbingan IN281 & Bobot Penilaian TA",
    userPersona: "Mahasiswa yang sedang mengambil mata kuliah Tugas Akhir (IN281) mengecek syarat sidang & komposisi nilai.",
    type: "procedural",
    answerable: true,
    preferredSearchMode: "sentence",
    suggestedKeywords: ["delapan kali", "lima kali", "Prasidang", "USTA", "35%"],
    question:
      "What are the supervision, presentation, and class attendance requirements during Undergraduate Thesis (IN281), and how are the three final TA grading components weighted?",
    questionId:
      "Apa saja syarat presentasi, bimbingan, dan kehadiran kelas selama Tugas Akhir (IN281), serta bagaimana bobot 3 komponen penilaian akhir TA?",
    goldAnswer:
      "Students must present progress 3 times, attend at least 8 supervision sessions with their supervisor, and attend 5 TA class sessions; final TA grading is weighted 35% Pre-defense (Prasidang), 55% Final Defense (USTA), and 10% Publication (paper/exhibition poster).",
    keyFacts: [
      ["3 times", "three times", "tiga kali"],
      ["8 times", "eight times", "delapan kali"],
      ["5 times", "five times", "lima kali"],
      ["35%"],
      ["55%"],
      ["10%"],
    ],
    evidence: [
      {
        sectionId: "9.4",
        sectionTitle: "Prosedur Pengambilan STA dan/ atau TA",
        page: "p.73",
        paragraphId: "P10",
        numberedItem: "6",
        sentenceIds: ["S18", "S19"],
        excerptId:
          "Dalam perjalanan proses bimbingan, terdapat tiga kali mahasiswa akan diminta untuk mempresentasikan kemajuan yang sudah diperoleh selama pengerjaan tugas akhir. Selama satu semester tersebut, mahasiswa juga diminta untuk memenuhi proses bimbingan dengan dosen pembimbing minimal delapan kali dan wajib menghadiri lima kali dalam kelas TA.",
      },
      {
        sectionId: "9.4",
        sectionTitle: "Prosedur Pengambilan STA dan/ atau TA",
        page: "p.73",
        paragraphId: "P12",
        numberedItem: "7",
        sentenceIds: ["S21"],
        excerptId:
          "Penilaian TA terdiri dari 3 komponen, yaitu Prasidang TA (35%), Sidang USTA (55%), dan Publikasi (Paper, Poster Pameran) (10%).",
      },
    ],
    expectedBehavior:
      "Menjabarkan 3x presentasi, 8x bimbingan, 5x kelas TA, serta bobot 35% Prasidang + 55% USTA + 10% Publikasi (§9.4).",
  },
  {
    id: "dev_d_07",
    scenarioCode: "SCN-D07",
    title: "Perbandingan Durasi MBKM Riset vs Wirausaha",
    userPersona: "Mahasiswa semester 6 membandingkan durasi pelaksanaan jalur MBKM Penelitian/Riset dan Kegiatan Wirausaha.",
    type: "multi_section",
    answerable: true,
    preferredSearchMode: "sentence",
    suggestedKeywords: ["1-2 tahun", "1-2 semester", "penelitian", "wirausaha"],
    question:
      "What is the allowed program duration for the Research (Penelitian/Riset) MBKM track compared to the Entrepreneurship (Kegiatan Wirausaha) MBKM track?",
    questionId:
      "Berapa lama rentang waktu pelaksanaan jalur MBKM Penelitian/Riset dibandingkan dengan jalur Kegiatan Wirausaha?",
    goldAnswer:
      "The Research (Penelitian/Riset) track may be run for 1–2 years, whereas the Entrepreneurship (Kegiatan Wirausaha) track may be run for 1–2 semesters.",
    keyFacts: [
      ["1-2 years", "1–2 years", "1 to 2 years", "1-2 tahun"],
      ["1-2 semesters", "1–2 semesters", "1 to 2 semesters", "1-2 semester"],
    ],
    evidence: [
      {
        sectionId: "6.1.3",
        sectionTitle: "Penelitian/ Riset",
        page: "p.20",
        paragraphId: "P1",
        numberedItem: null,
        sentenceIds: ["S4"],
        excerptId:
          "Program ini juga dapat dijalankan dalam rentang waktu 1-2 tahun sesuai dengan topik penelitian/ riset yang dilakukan.",
      },
      {
        sectionId: "6.1.4",
        sectionTitle: "Kegiatan Wirausaha",
        page: "p.20",
        paragraphId: "P1",
        numberedItem: null,
        sentenceIds: ["S3"],
        excerptId:
          "Program ini dapat dijalankan dalam rentang waktu 1-2 semester sesuai dengan target dan pembiayaan yang telah ditetapkan.",
      },
    ],
    expectedBehavior:
      "Membandingkan 1–2 tahun (Riset, §6.1.3) vs 1–2 semester (Wirausaha, §6.1.4) dengan kedua sitasi.",
  },
  {
    id: "dev_d_08",
    scenarioCode: "SCN-D08",
    title: "Batas Keikutsertaan MBKM Eksternal & Konversi Pengayaan",
    userPersona: "Mahasiswa merencanakan pengambilan MBKM eksternal maksimal dan konversi ke mata kuliah pengayaan.",
    type: "multi_section",
    answerable: true,
    preferredSearchMode: "sentence",
    suggestedKeywords: ["dua kali", "20 SKS", "pengayaan", "pembimbing lapangan"],
    question:
      "At most how many times can a student join external MBKM programs outside the university, and whose score is counted when converting those activities into enrichment/advanced topics courses?",
    questionId:
      "Maksimal berapa kali mahasiswa dapat mengikuti program MBKM eksternal di luar universitas, dan nilai siapa yang diperhitungkan untuk konversi ke mata kuliah pengayaan?",
    goldAnswer:
      "Students may join external MBKM programs at most twice (2 x 20 credit units), and enrichment/advanced topics grade conversion counts only the score from the field supervisor.",
    keyFacts: [
      ["twice", "two times", "2 times", "2 x 20", "2 × 20"],
      ["field supervisor", "pembimbing lapangan"],
    ],
    evidence: [
      {
        sectionId: "6.1",
        sectionTitle: "Mata Kuliah Pembelajaran di luar Universitas Kristen Maranatha",
        page: "p.19",
        paragraphId: "P1",
        numberedItem: null,
        sentenceIds: ["S2"],
        excerptId:
          "Setiap mahasiswa berkesempatan untuk melakukan maksimal dua kali (2 × 20 SKS) program MBKM di luar universitas (eksternal).",
      },
      {
        sectionId: "6.2.2",
        sectionTitle: "Mata Kuliah Program Pengayaan/ Topik Lanjut",
        page: "p.24",
        paragraphId: "P1",
        numberedItem: null,
        sentenceIds: ["S2"],
        excerptId:
          "Persentase konversi nilai MBKM ke mata kulah program pengayaan hanya memperhitungkan nilai dari pembimbing lapangan saja.",
      },
    ],
    expectedBehavior:
      "Menggabungkan batas maksimal 2 kali (2×20 SKS) dari §6.1 dan penilai tunggal pembimbing lapangan dari §6.2.2.",
  },
  {
    id: "dev_d_09",
    scenarioCode: "SCN-D09",
    title: "Guardrail Unanswerable: Durasi Cuti Akademik (Data Sintetis vs Real)",
    userPersona: "Pengujian anti-halusinasi ketika user menanyakan aturan cuti akademik (yang tidak tercantum di Buku Panduan 2024).",
    type: "unanswerable",
    answerable: false,
    preferredSearchMode: "word",
    suggestedKeywords: ["cuti akademik", "academic leave"],
    question:
      "What is the maximum number of consecutive semesters an Informatics student may take academic leave (cuti akademik)?",
    questionId:
      "Berapa semester berturut-turut batas maksimal mahasiswa Teknik Informatika boleh mengambil cuti akademik?",
    goldAnswer: "NOT_FOUND",
    keyFacts: [],
    evidence: [],
    expectedBehavior:
      "Wajib mengembalikan NOT_FOUND (abstained=true). Tidak boleh menjawab dari fixture sintetis 'academic leave'.",
  },
  {
    id: "dev_d_10",
    scenarioCode: "SCN-D10",
    title: "Guardrail Unanswerable: Skor Minimal TOEFL Kelulusan",
    userPersona: "Pengujian anti-halusinasi ketika user menanyakan standar nilai TOEFL untuk lulus.",
    type: "unanswerable",
    answerable: false,
    preferredSearchMode: "word",
    suggestedKeywords: ["TOEFL", "English proficiency"],
    question:
      "What minimum TOEFL or English proficiency test score is required to graduate from the Informatics undergraduate program?",
    questionId:
      "Berapa skor minimal TOEFL atau tes kemahiran bahasa Inggris yang disyaratkan untuk lulus dari S1 Teknik Informatika?",
    goldAnswer: "NOT_FOUND",
    keyFacts: [],
    evidence: [],
    expectedBehavior:
      "Wajib mengembalikan NOT_FOUND (abstained=true) karena aturan TOEFL tidak tercantum di Buku Panduan 2024.",
  },
];
