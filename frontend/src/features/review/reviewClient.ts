// API client for the Bilingual Corpus Review & Diff viewer.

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

export async function fetchReviewSections(): Promise<CorpusReviewResponse> {
  if (isMockMode()) return MOCK_REVIEW_RESPONSE;
  const res = await fetch("/api/review/sections");
  if (!res.ok) throw new Error(`API ${res.status}`);
  return (await res.json()) as CorpusReviewResponse;
}

export async function saveSectionReview(
  req: SaveReviewRequest,
): Promise<CorpusReviewSection> {
  if (isMockMode()) {
    return {
      section_id: req.section_id,
      page_start: 1,
      page_end: 1,
      is_priority: true,
      id_title: "",
      id_text: "",
      draft_title: req.reviewed_title,
      draft_text: req.reviewed_text,
      reviewed_title: req.reviewed_title,
      reviewed_text: req.reviewed_text,
      has_changes: true,
      review: {
        section_id: req.section_id,
        reviewer: req.reviewer,
        review_date: "2026-11-29",
        status: req.status,
        error_type: req.status === "approved" ? "none" : req.error_type,
        source_excerpt: req.source_excerpt,
        draft_en_excerpt: req.draft_en_excerpt,
        corrected_en_excerpt: req.corrected_en_excerpt,
        notes: req.notes,
      },
    };
  }
  const res = await fetch("/api/review/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${detail}`);
  }
  return (await res.json()) as CorpusReviewSection;
}
