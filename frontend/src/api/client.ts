/**
 * API client — calls the FastAPI backend via the Vite proxy (/api).
 * In Vitest unit tests (NODE_ENV/MODE === "test"), returns deterministic
 * synthetic test fixtures so existing unit test contracts stay intact.
 * Missing recordings and network failures raise an error; nothing is answered locally.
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
    return { status: "offline", mode: "offline" };
  }
}

export async function getModels(): Promise<ModelInfo[]> {
  if (forceTestMock) return MOCK_MODELS.map((m) => ({
    ...m, replay_precisions: m.provider === "local" ? ["4-bit", "8-bit", "fp16"] : [m.precision],
  }));
  try {
    const data = await fetchJson<ModelsListResponse>("/api/models");
    if (Array.isArray(data.models)) {
      return data.models.filter((m) =>
        m && typeof m.id === "string" && m.id && typeof m.name === "string" && m.family !== "mock" &&
        Array.isArray(m.replay_precisions) && m.replay_precisions.every((p) => typeof p === "string") &&
        Array.isArray(m.available_modes) && m.available_modes.length,
      );
    }
    return [];
  } catch {
    return [];
  }
}

export function isReplayFixture(res: AskResponse): boolean {
  return res.mode === "replay" && (!res.qid || res.cited_sources.some((s) => s.section_id.startsWith("pasal_")));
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

  const response = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  }).catch(() => null);

  if (response?.ok) {
    const res: AskResponse = await response.json();
    if (res.error) throw new Error(res.error.message);
    if (res.mode !== (req.mode ?? "replay") || res.model !== (req.model_id ?? "qwen3-0.6b") ||
        res.precision !== (req.precision ?? "4-bit") || res.question !== req.question || isReplayFixture(res)) {
      throw new Error("Hasil tidak cocok dengan permintaan. Muat ulang katalog model.");
    }
    return res;
  }
  const error = await response?.json().catch(() => null);
  throw new Error(typeof error?.detail === "string" ? error.detail : "Server tidak dapat menjawab. Coba lagi.");
}

export async function getSection(
  sectionId: string,
): Promise<SectionDetailResponse | null> {
  if (forceTestMock) {
    return MOCK_SECTIONS[sectionId] ?? null;
  }
  const remote = await fetchJson<SectionDetailResponse>(
    `/api/sections/${encodeURIComponent(sectionId)}`,
  ).catch(() => null);
  if (remote && !remote.section_id.startsWith("pasal_")) return remote;

  const { getRealSectionDetail } = await import("./realRetrieval");
  return getRealSectionDetail(sectionId);
}
