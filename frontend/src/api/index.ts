/**
 * Public API barrel — re-exports types, client functions, and real handbook index.
 * Owner: Member D (frontend lead).
 */

export type {
  AskRequest,
  AskResponse,
  CompareRequest,
  CompareResponse,
  HealthResponse,
  ModelInfo,
  ModelsListResponse,
  SectionDetailResponse,
  SourceCitation,
  ApiError,
} from "./types";

export { getHealth, getModels, askQuestion, getSection, setUseMock } from "./client";
export {
  HANDBOOK_CORPUS,
  getRealHandbookSection,
  searchHandbookEvidence,
  searchByParagraph,
  searchByWord,
  searchBySentence,
  getWordFrequencySummary,
  type SearchGranularity,
  type EvidenceSearchHit,
  type HandbookSection,
} from "./documentIndex";
export { answerFromRealHandbook, getRealSectionDetail } from "./realRetrieval";
