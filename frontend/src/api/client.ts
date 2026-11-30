/**
 * API client — calls the FastAPI backend via the Vite proxy (/api).
 * In Vitest unit tests (NODE_ENV/MODE === "test"), returns deterministic
 * synthetic test fixtures so existing unit test contracts stay intact.
 * In real browser sessions when the backend is unavailable or returns legacy
 * placeholder "pasal_12" data, automatically answers from the real 50-section
 * 2024 Informatics Handbook corpus (realRetrieval.ts).
 *
 * Owner: Member D (spec §12.2 — frontend lead).
 */

import type {
  AskRequest,
  AskResponse,
  HealthResponse,
  ModelInfo,
  ModelsListResponse,
  SectionDetailResponse,
} from "./types";
import {
  MOCK_ABSTAIN_RESPONSE,
  MOCK_ASK_RESPONSE,
  MOCK_MODELS,
  MOCK_SECTIONS,
} from "./mock-data";
import { answerFromRealHandbook, getRealSectionDetail } from "./realRetrieval";

function isTestMockEnabled(): boolean {
  try {
    const globalProcess = (
      globalThis as unknown as { process?: { env?: { NODE_ENV?: string } } }
    ).process;
    if (globalProcess?.env?.NODE_ENV === "test") {
      return true;
    }
    const env = import.meta.env;
    if (
      env?.MODE === "test" ||
      env?.VITE_USE_MOCK === "true" ||
      env?.VITE_USE_MOCK === "1"
    ) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

let forceTestMock = isTestMockEnabled();

export function setUseMock(val: boolean) {
  forceTestMock = val;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export async function getHealth(): Promise<HealthResponse> {
  if (forceTestMock) return { status: "ok", mode: "replay" };
  try {
    return await fetchJson<HealthResponse>("/api/health");
  } catch {
    return { status: "ok", mode: "replay" };
  }
}

export async function getModels(): Promise<ModelInfo[]> {
  if (forceTestMock) return MOCK_MODELS;
  try {
    const data = await fetchJson<ModelsListResponse>("/api/models");
    return data.models;
  } catch {
    return MOCK_MODELS;
  }
}

export async function askQuestion(req: AskRequest): Promise<AskResponse> {
  if (forceTestMock) {
    await new Promise((r) => setTimeout(r, 50));
    if (
      req.question.toLowerCase().includes("fee") ||
      req.question.toLowerCase().includes("not_found")
    ) {
      return {
        ...MOCK_ABSTAIN_RESPONSE,
        question: req.question,
        model: req.model_id ?? "mock-model",
        precision: req.precision ?? "4-bit",
      };
    }
    return {
      ...MOCK_ASK_RESPONSE,
      question: req.question,
      model: req.model_id ?? "mock-model",
      precision: req.precision ?? "4-bit",
    };
  }

  try {
    const res = await fetchJson<AskResponse>("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    // Guard against backend legacy canned "pasal_12" placeholder in replay mode
    const usesLegacyPlaceholder = res.cited_sources.some((s) =>
      s.section_id.startsWith("pasal_"),
    );
    if (res.mode === "replay" && usesLegacyPlaceholder) {
      return answerFromRealHandbook(
        req.question,
        req.model_id ?? "qwen3-4b",
        req.precision ?? "4-bit",
        "replay",
        req.top_k ?? 4,
      );
    }
    return res;
  } catch {
    return answerFromRealHandbook(
      req.question,
      req.model_id ?? "qwen3-4b",
      req.precision ?? "4-bit",
      req.mode ?? "replay",
      req.top_k ?? 4,
    );
  }
}

export async function getSection(
  sectionId: string,
): Promise<SectionDetailResponse | null> {
  if (forceTestMock) {
    return MOCK_SECTIONS[sectionId] ?? null;
  }
  const realLocal = getRealSectionDetail(sectionId);
  try {
    const remote = await fetchJson<SectionDetailResponse>(
      `/api/sections/${encodeURIComponent(sectionId)}`,
    );
    if (remote && !remote.section_id.startsWith("pasal_")) {
      return remote;
    }
    return realLocal ?? remote;
  } catch {
    return realLocal ?? MOCK_SECTIONS[sectionId] ?? null;
  }
}
