/**
 * Multi-granularity document index over the real 2024 Informatics Handbook.
 * Supports searching across 3 explicit structural levels:
 *   1. "paragraph" — Paragraph / numbered item chunks (§section · P#)
 *   2. "word"      — Inverted word/code index (token -> postings)
 *   3. "sentence"  — Sentence-level index (§section · P# · S#)
 *
 * Owner: Member D.
 */

import rawCorpus from "../data/handbookCorpus.json";
import type { SectionDetailResponse } from "./types";

export type SearchGranularity = "paragraph" | "word" | "sentence";

export interface IndexedSentence {
  sentence_id: string;
  global_index: number;
  text: string;
}

export interface IndexedParagraph {
  paragraph_id: string;
  paragraph_index: number;
  numbered_label: string | null;
  text: string;
  sentences: IndexedSentence[];
}

export interface HandbookSection {
  section_id: string;
  title: string;
  title_en: string;
  page_start: number;
  page_end: number;
  text: string;
  paragraphs: IndexedParagraph[];
}

export interface HandbookCorpusPayload {
  source_document: string;
  source_sha256?: string;
  total_sections: number;
  total_paragraphs: number;
  total_sentences: number;
  total_unique_words: number;
  sections: HandbookSection[];
}

export interface EvidenceSearchHit {
  mode: SearchGranularity;
  section_id: string;
  section_title: string;
  title_en: string;
  page_start: number;
  page_end: number;
  paragraph_id: string;
  numbered_label: string | null;
  sentence_id: string | null;
  global_sentence_index: number | null;
  score: number;
  matched_terms: string[];
  text: string;
  word_occurrences: number;
}

export interface WordIndexEntry {
  word: string;
  total_occurrences: number;
  postings: Array<{
    section_id: string;
    paragraph_id: string;
    sentence_id: string;
    global_sentence_index: number;
    count: number;
  }>;
}

export const HANDBOOK_CORPUS = rawCorpus as HandbookCorpusPayload;

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "can", "do", "does",
  "for", "from", "how", "if", "in", "is", "it", "may", "must", "of", "on",
  "or", "the", "to", "what", "when", "where", "which", "who", "with", "many",
  "ada", "adalah", "akan", "apa", "atau", "bagi", "bahwa", "berdasarkan",
  "berapa", "bila", "bisa", "dalam", "dan", "dari", "dapat", "dengan", "di",
  "harus", "ini", "itu", "jika", "ke", "kepada", "oleh", "pada", "para",
  "sebagai", "secara", "serta", "sudah", "telah", "tersebut", "tidak",
  "untuk", "yang", "apa", "bagaimana",
]);

const BILINGUAL_SYNONYMS: Record<string, string[]> = {
  accreditation: ["akreditasi", "unggul", "lam-infokom", "069"],
  akreditasi: ["accreditation", "unggul", "lam-infokom"],
  grade: ["peringkat", "nilai", "huruf", "mutu", "pap"],
  achieved: ["mencapai", "memperoleh"],
  decree: ["keputusan", "sk", "rektor"],
  decrees: ["keputusan", "sk", "rektor"],
  curriculum: ["kurikulum", "sk"],
  kurikulum: ["curriculum", "sk"],
  credit: ["sks", "kredit"],
  credits: ["sks", "kredit"],
  units: ["sks"],
  sks: ["credit", "credits"],
  theory: ["teori", "tatap", "muka", "terstruktur", "mandiri"],
  practicum: ["praktikum", "berpraktikum"],
  minutes: ["menit"],
  allocated: ["terdiri", "setara", "menit"],
  required: ["wajib", "minimal"],
  elective: ["pilihan", "peminatan"],
  specialization: ["peminatan", "jalur"],
  tracks: ["jalur", "peminatan"],
  practical: ["kerja", "praktik", "kp", "in270"],
  internship: ["magang", "kerja", "praktik", "kp"],
  thesis: ["tugas", "akhir", "ta", "skripsi", "in281"],
  seminar: ["seminar", "sta", "in280"],
  comprehensive: ["komprehensif", "ujian", "portofolio"],
  portfolio: ["portofolio", "proyek"],
  recent: ["maksimal", "terakhir", "bulan"],
  months: ["bulan"],
  years: ["tahun"],
  semesters: ["semester"],
  supervision: ["bimbingan", "pembimbing", "pic"],
  guidance: ["bimbingan", "pembimbing", "pic"],
  supervisor: ["pembimbing", "supervisor", "evaluator"],
  mentor: ["pembimbing", "lapangan"],
  field: ["lapangan"],
  attendance: ["menghadiri", "pertemuan", "kelas"],
  present: ["mempresentasikan", "presentasi"],
  upload: ["mengupload", "website", "dokumen"],
  documents: ["dokumen", "dokumen-dokumen", "deskripsi", "dkbs", "transkrip"],
  defense: ["sidang", "uskp", "usta", "prasidang"],
  "pre-defense": ["prasidang"],
  publication: ["publikasi", "paper", "poster"],
  weighted: ["komponen", "bobot", "prasidang", "usta", "publikasi"],
  grading: ["penilaian", "bobot", "komponen"],
  conversion: ["konversi", "nilai", "pap"],
  enrichment: ["pengayaan", "topik", "lanjut"],
  research: ["penelitian", "riset"],
  entrepreneurship: ["wirausaha", "kewirausahaan", "start-up"],
  exchange: ["pertukaran", "pelajar"],
  external: ["eksternal", "luar", "universitas"],
  twice: ["dua", "kali", "20"],
  duration: ["rentang", "waktu", "tahun", "semester", "lamanya"],
  penalty: ["dikurangi", "sanksi", "gagal"],
  gpa: ["ipk"],
  ipk: ["gpa"],
  certification: ["sertifikasi", "cisco", "mikrotik", "aws", "huawei"],
  contact: ["kontak", "email", "website"],
  vision: ["visi"],
  mission: ["misi"],
  values: ["nilai-nilai", "integritas", "kepedulian", "keprimaan"],
  mbkm: ["merdeka", "belajar", "kampus", "eksternal"],
  minimum: ["minimal", "setidak-tidaknya"],
  prerequisite: ["prasyarat", "syarat", "lulus"],
};

const TOKEN_RE = /[a-z0-9]+(?:[./-][a-z0-9]+)*/g;

export function tokenizeText(text: string, dropStopwords = false): string[] {
  const matches = text.toLowerCase().match(TOKEN_RE) ?? [];
  const out: string[] = [];
  const seen = new Set<string>();

  for (const raw of matches) {
    const clean = raw.replace(/^[.,;:!?()[\]"']+|[.,;:!?()[\]"']+$/g, "");
    if (!clean) continue;
    if (dropStopwords && STOPWORDS.has(clean)) continue;
    if (!seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
    if (clean.includes("-") || clean.includes("/")) {
      for (const part of clean.split(/[-/]/)) {
        if (part.length >= 2 && (!dropStopwords || !STOPWORDS.has(part)) && !seen.has(part)) {
          seen.add(part);
          out.push(part);
        }
      }
    }
  }
  return out;
}

export function expandQueryTerms(query: string): string[] {
  let base = tokenizeText(query, true);
  if (base.length === 0) {
    base = tokenizeText(query, false);
  }
  const expanded: string[] = [];
  const seen = new Set<string>();
  for (const tok of base) {
    if (!seen.has(tok)) {
      seen.add(tok);
      expanded.push(tok);
    }
    for (const syn of BILINGUAL_SYNONYMS[tok] ?? []) {
      if (!seen.has(syn)) {
        seen.add(syn);
        expanded.push(syn);
      }
    }
  }
  return expanded;
}

/* ------------------------------------------------------------------ */
/*  Pre-computed flat indices built once from handbookCorpus.json     */
/* ------------------------------------------------------------------ */

interface FlatParagraph {
  section: HandbookSection;
  paragraph: IndexedParagraph;
  searchTokens: Set<string>;
  searchTextLower: string;
}

interface FlatSentence {
  section: HandbookSection;
  paragraph: IndexedParagraph;
  sentence: IndexedSentence;
  searchTokens: Set<string>;
  bodyLower: string;
}

const SECTION_MAP = new Map<string, HandbookSection>();
const FLAT_PARAGRAPHS: FlatParagraph[] = [];
const FLAT_SENTENCES: FlatSentence[] = [];
const WORD_INDEX = new Map<string, WordIndexEntry>();

for (const sec of HANDBOOK_CORPUS.sections) {
  SECTION_MAP.set(sec.section_id, sec);
  for (const par of sec.paragraphs) {
    const combinedPar = `${sec.title} ${sec.title_en} ${par.text}`;
    FLAT_PARAGRAPHS.push({
      section: sec,
      paragraph: par,
      searchTokens: new Set(tokenizeText(combinedPar, false)),
      searchTextLower: combinedPar.toLowerCase(),
    });

    for (const sent of par.sentences) {
      const combinedSent = `${sec.title} ${sec.title_en} ${sent.text}`;
      FLAT_SENTENCES.push({
        section: sec,
        paragraph: par,
        sentence: sent,
        searchTokens: new Set(tokenizeText(combinedSent, false)),
        bodyLower: sent.text.toLowerCase(),
      });

      // Count exact word tokens inside sentence body + English title
      const rawMatches = `${sent.text} ${sec.title_en}`.toLowerCase().match(TOKEN_RE) ?? [];
      const counts = new Map<string, number>();
      for (const m of rawMatches) {
        const clean = m.replace(/^[.,;:!?()[\]"']+|[.,;:!?()[\]"']+$/g, "");
        if (!clean) continue;
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
        if (clean.includes("-") || clean.includes("/")) {
          for (const part of clean.split(/[-/]/)) {
            if (part.length >= 2) {
              counts.set(part, (counts.get(part) ?? 0) + 1);
            }
          }
        }
      }
      for (const [word, cnt] of counts.entries()) {
        let entry = WORD_INDEX.get(word);
        if (!entry) {
          entry = { word, total_occurrences: 0, postings: [] };
          WORD_INDEX.set(word, entry);
        }
        entry.total_occurrences += cnt;
        entry.postings.push({
          section_id: sec.section_id,
          paragraph_id: par.paragraph_id,
          sentence_id: sent.sentence_id,
          global_sentence_index: sent.global_index,
          count: cnt,
        });
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Public Lookup & 3-Mode Search API                                 */
/* ------------------------------------------------------------------ */

export function getRealHandbookSection(sectionId: string): HandbookSection | null {
  return SECTION_MAP.get(sectionId) ?? null;
}

export function toSectionDetailResponse(sec: HandbookSection): SectionDetailResponse {
  const chapterNum = sec.section_id.split(".")[0];
  return {
    section_id: sec.section_id,
    chapter: `Chapter ${chapterNum} (pp. ${sec.page_start}–${sec.page_end})`,
    article: `§${sec.section_id} — ${sec.title}`,
    title: sec.title_en ? `${sec.title} (${sec.title_en})` : sec.title,
    text: sec.text,
  };
}

export function searchByParagraph(query: string, topK = 6): EvidenceSearchHit[] {
  const terms = expandQueryTerms(query);
  if (terms.length === 0) return [];

  const hits: EvidenceSearchHit[] = [];
  for (const item of FLAT_PARAGRAPHS) {
    const matched = terms.filter(
      (t) => item.searchTokens.has(t) || (t.length >= 4 && item.searchTextLower.includes(t)),
    );
    if (matched.length === 0) continue;
    const uniqueMatched = Array.from(new Set(matched));
    const titleLower = `${item.section.title} ${item.section.title_en}`.toLowerCase();
    const titleBonus = uniqueMatched.reduce(
      (acc, t) => acc + (titleLower.includes(t) ? 0.5 : 0),
      0,
    );
    const bodyLower = item.paragraph.text.toLowerCase();
    const bodyHits = uniqueMatched.filter((t) => bodyLower.includes(t)).length;
    const score = Number((bodyHits * 1.2 + uniqueMatched.length * 0.6 + titleBonus).toFixed(2));

    hits.push({
      mode: "paragraph",
      section_id: item.section.section_id,
      section_title: item.section.title,
      title_en: item.section.title_en,
      page_start: item.section.page_start,
      page_end: item.section.page_end,
      paragraph_id: item.paragraph.paragraph_id,
      numbered_label: item.paragraph.numbered_label,
      sentence_id: null,
      global_sentence_index: null,
      score,
      matched_terms: uniqueMatched,
      text: item.paragraph.text,
      word_occurrences: bodyHits,
    });
  }

  hits.sort((a, b) => b.score - a.score || a.section_id.localeCompare(b.section_id));
  return hits.slice(0, topK);
}

export function searchBySentence(query: string, topK = 6): EvidenceSearchHit[] {
  const terms = expandQueryTerms(query);
  if (terms.length === 0) return [];

  const hits: EvidenceSearchHit[] = [];
  for (const item of FLAT_SENTENCES) {
    const matched = terms.filter(
      (t) => item.searchTokens.has(t) || (t.length >= 4 && item.bodyLower.includes(t)),
    );
    if (matched.length === 0) continue;
    const uniqueMatched = Array.from(new Set(matched));
    const bodyHits = uniqueMatched.filter((t) => item.bodyLower.includes(t)).length;
    if (bodyHits === 0) continue;
    const score = Number((bodyHits * 1.4 + uniqueMatched.length * 0.4).toFixed(2));

    hits.push({
      mode: "sentence",
      section_id: item.section.section_id,
      section_title: item.section.title,
      title_en: item.section.title_en,
      page_start: item.section.page_start,
      page_end: item.section.page_end,
      paragraph_id: item.paragraph.paragraph_id,
      numbered_label: item.paragraph.numbered_label,
      sentence_id: item.sentence.sentence_id,
      global_sentence_index: item.sentence.global_index,
      score,
      matched_terms: uniqueMatched,
      text: item.sentence.text,
      word_occurrences: bodyHits,
    });
  }

  hits.sort(
    (a, b) =>
      b.score - a.score ||
      (a.global_sentence_index ?? 0) - (b.global_sentence_index ?? 0),
  );
  return hits.slice(0, topK);
}

export function searchByWord(query: string, topK = 8): EvidenceSearchHit[] {
  const terms = expandQueryTerms(query);
  if (terms.length === 0) return [];

  const agg = new Map<
    string,
    {
      section: HandbookSection;
      paragraph: IndexedParagraph;
      sentence: IndexedSentence;
      terms: Set<string>;
      occurrences: number;
    }
  >();

  for (const term of terms) {
    const entry = WORD_INDEX.get(term);
    if (!entry) continue;
    for (const p of entry.postings) {
      const key = `${p.section_id}::${p.paragraph_id}::${p.sentence_id}`;
      let existing = agg.get(key);
      if (!existing) {
        const sec = SECTION_MAP.get(p.section_id);
        const par = sec?.paragraphs.find((x) => x.paragraph_id === p.paragraph_id);
        const sent = par?.sentences.find((x) => x.sentence_id === p.sentence_id);
        if (!sec || !par || !sent) continue;
        existing = {
          section: sec,
          paragraph: par,
          sentence: sent,
          terms: new Set(),
          occurrences: 0,
        };
        agg.set(key, existing);
      }
      existing.terms.add(term);
      existing.occurrences += p.count;
    }
  }

  const hits: EvidenceSearchHit[] = [];
  for (const val of agg.values()) {
    const matchedTerms = Array.from(val.terms).sort();
    const score = Number((matchedTerms.length * 2 + val.occurrences * 0.25).toFixed(2));
    hits.push({
      mode: "word",
      section_id: val.section.section_id,
      section_title: val.section.title,
      title_en: val.section.title_en,
      page_start: val.section.page_start,
      page_end: val.section.page_end,
      paragraph_id: val.paragraph.paragraph_id,
      numbered_label: val.paragraph.numbered_label,
      sentence_id: val.sentence.sentence_id,
      global_sentence_index: val.sentence.global_index,
      score,
      matched_terms: matchedTerms,
      text: val.sentence.text,
      word_occurrences: val.occurrences,
    });
  }

  hits.sort((a, b) => b.score - a.score || b.word_occurrences - a.word_occurrences);
  return hits.slice(0, topK);
}

export function searchHandbookEvidence(
  query: string,
  mode: SearchGranularity,
  topK = 8,
): EvidenceSearchHit[] {
  if (mode === "paragraph") return searchByParagraph(query, topK);
  if (mode === "word") return searchByWord(query, topK);
  return searchBySentence(query, topK);
}

export function getWordFrequencySummary(query: string): Array<{ word: string; total_occurrences: number }> {
  const terms = expandQueryTerms(query);
  const out: Array<{ word: string; total_occurrences: number }> = [];
  for (const t of terms) {
    const entry = WORD_INDEX.get(t);
    if (entry && entry.total_occurrences > 0) {
      out.push({ word: t, total_occurrences: entry.total_occurrences });
    }
  }
  out.sort((a, b) => b.total_occurrences - a.total_occurrences);
  return out.slice(0, 12);
}
