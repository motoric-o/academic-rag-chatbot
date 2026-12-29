// API client for the Bilingual Corpus Review & Diff viewer.
// Falls back cleanly to the bundled 50-section handbook corpus + aligned EN source locator
// when the FastAPI backend is offline (HTTP 500 / network error).

import { loadSourceLocator } from "@/lib/sourceTrail";

export interface ReviewLogEntry {
  section_id: string;
  reviewer: string;
  review_date: string;
  status: "approved" | "corrected" | "flagged";
  error_type: string;
  source_excerpt: string;
  draft_en_excerpt: string;
  corrected_en_excerpt: string;
  notes: string;
}

export interface CorpusReviewSection {
  section_id: string;
  page_start: number;
  page_end: number;
  is_priority: boolean;
  id_title: string;
  id_text: string;
  draft_title: string;
  draft_text: string;
  reviewed_title: string;
  reviewed_text: string;
  has_changes: boolean;
  review: ReviewLogEntry | null;
}

export interface CorpusReviewResponse {
  available: boolean;
  message: string | null;
  total_sections: number;
  reviewed_count: number;
  priority_total: number;
  priority_reviewed: number;
  error_rate: number | null;
  sections: CorpusReviewSection[];
  offline_fallback?: boolean;
}

export interface SaveReviewRequest {
  section_id: string;
  reviewer: string;
  status: "approved" | "corrected" | "flagged";
  error_type: string;
  source_excerpt: string;
  draft_en_excerpt: string;
  corrected_en_excerpt: string;
  reviewed_title: string;
  reviewed_text: string;
  notes: string;
}

function isMockMode(): boolean {
  try {
    const globalProcess = (
      globalThis as unknown as { process?: { env?: { NODE_ENV?: string } } }
    ).process;
    if (globalProcess?.env?.NODE_ENV === "test") return true;
    const env = import.meta.env;
    if (env?.MODE === "test" || env?.VITE_USE_MOCK === "true") return true;
  } catch {
    // ignore
  }
  return false;
}

export const MOCK_REVIEW_RESPONSE: CorpusReviewResponse = {
  available: true,
  message: null,
  total_sections: 2,
  reviewed_count: 1,
  priority_total: 2,
  priority_reviewed: 1,
  error_rate: 1.0,
  sections: [
    {
      section_id: "6.1.10",
      page_start: 22,
      page_end: 23,
      is_priority: true,
      id_title: "Konversi Nilai",
      id_text: "Deskripsi pekerjaan harus relevan dengan materi dan kompetensi mata kuliah.",
      draft_title: "Grade Conversion",
      draft_text: "Job description must be relevant to the material dan -> and competencies.",
      reviewed_title: "Grade Conversion",
      reviewed_text: "Job description must be relevant to the material and competencies.",
      has_changes: true,
      review: {
        section_id: "6.1.10",
        reviewer: "A",
        review_date: "2026-11-29",
        status: "corrected",
        error_type: "mistranslation",
        source_excerpt: "dan kompetensi",
        draft_en_excerpt: "dan -> and competencies",
        corrected_en_excerpt: "and competencies",
        notes: "Removed untranslated Indonesian word",
      },
    },
    {
      section_id: "8.1",
      page_start: 67,
      page_end: 67,
      is_priority: true,
      id_title: "Syarat mengambil Kerja Praktik",
      id_text: "1. Menyelesaikan minimal 60 SKS\n2. IPK >= 2.0",
      draft_title: "Requirements to take Practical Work",
      draft_text: "1. Complete at least 60 credit units\n2. Cumulative GPA >= 2.0",
      reviewed_title: "Requirements to take Practical Work",
      reviewed_text: "1. Complete at least 60 credit units\n2. Cumulative GPA >= 2.0",
      has_changes: false,
      review: null,
    },
  ],
};

// Same bilingual batch as regqa.translate.review_log.PRIORITY.
const PRIORITY_IDS = new Set(
  "4.2 6.1.9 6.1.10 6.2.1 6.2.2 8.1 8.2 8.3 8.4 8.5 8.6 8.7 9.1 9.2 9.3 9.4".split(" "),
);

const localEdits = new Map<string, Partial<CorpusReviewSection>>();

async function buildOfflineReview(): Promise<CorpusReviewResponse> {
  const [{ default: handbookCorpus }, locator] = await Promise.all([
    import("../../data/handbookCorpus.json"),
    loadSourceLocator().catch(() => null),
  ]);

  const sections: CorpusReviewSection[] = handbookCorpus.sections.map((sec) => {
    const locSec = locator?.sections[sec.section_id];
    const enSentences = locSec?.sentences.map((s) => s.en).filter(Boolean).join("\n") ?? "";
    const local = localEdits.get(sec.section_id);

    const base: CorpusReviewSection = {
      section_id: sec.section_id,
      page_start: sec.page_start,
      page_end: sec.page_end,
      is_priority: PRIORITY_IDS.has(sec.section_id),
      id_title: sec.title,
      id_text: sec.text,
      draft_title: sec.title_en,
      draft_text: enSentences,
      reviewed_title: sec.title_en,
      reviewed_text: enSentences,
      has_changes: false,
      review: null,
    };
    return local ? { ...base, ...local } : base;
  });

  const reviewedCount = sections.filter((s) => s.review !== null).length;
  const prioritySections = sections.filter((s) => s.is_priority);
  const priorityReviewed = prioritySections.filter((s) => s.review !== null).length;
  const errorsFound = sections.filter((s) => s.review && s.review.status !== "approved").length;

  return {
    available: true,
    message: locator ? null : "Terjemahan gagal dimuat. Teks Indonesia tetap tersedia untuk dibaca.",
    total_sections: sections.length,
    reviewed_count: reviewedCount,
    priority_total: prioritySections.length,
    priority_reviewed: priorityReviewed,
    error_rate: reviewedCount > 0 ? errorsFound / reviewedCount : null,
    sections,
    offline_fallback: true,
  };
}

export async function fetchReviewSections(): Promise<CorpusReviewResponse> {
  if (isMockMode()) return MOCK_REVIEW_RESPONSE;
  try {
    const res = await fetch("/api/review/sections");
    if (res.ok) {
      const data = (await res.json()) as CorpusReviewResponse;
      if (data.available && Array.isArray(data.sections)) return data;
      const local = await buildOfflineReview();
      local.message ??= data.message ?? "Korpus tinjauan belum tersedia di server.";
      return local;
    }
  } catch {
    // Backend offline — fall through to bundled real corpus.
  }
  return buildOfflineReview();
}

export async function saveSectionReview(
  req: SaveReviewRequest,
  localSection?: CorpusReviewSection,
): Promise<CorpusReviewSection> {
  if (!localSection && !isMockMode()) {
    const res = await fetch("/api/review/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(typeof body?.detail === "string" ? body.detail : `Gagal menyimpan (HTTP ${res.status}).`);
    }
    const saved = (await res.json()) as CorpusReviewSection;
    if (saved.section_id !== req.section_id || saved.review?.status !== req.status || saved.review.reviewer !== req.reviewer) {
      throw new Error("Server belum mengonfirmasi penyimpanan.");
    }
    return saved;
  }

  const section = localSection ?? MOCK_REVIEW_RESPONSE.sections.find((s) => s.section_id === req.section_id);
  if (!section || section.section_id !== req.section_id) throw new Error("Bagian tidak ditemukan.");
  const saved: CorpusReviewSection = {
    ...section,
    reviewed_title: req.reviewed_title,
    reviewed_text: req.reviewed_text,
    has_changes: req.reviewed_title !== section.draft_title || req.reviewed_text !== section.draft_text,
    review: {
      section_id: req.section_id,
      reviewer: req.reviewer,
      review_date: new Date().toISOString().slice(0, 10),
      status: req.status,
      error_type: req.status === "approved" ? "none" : req.error_type,
      source_excerpt: req.source_excerpt,
      draft_en_excerpt: req.draft_en_excerpt,
      corrected_en_excerpt: req.corrected_en_excerpt,
      notes: req.notes,
    },
  };

  localEdits.set(req.section_id, {
    reviewed_title: saved.reviewed_title,
    reviewed_text: saved.reviewed_text,
    has_changes: saved.has_changes,
    review: saved.review,
  });
  return saved;
}
