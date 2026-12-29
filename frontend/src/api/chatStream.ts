/**
 * Live chat client: POST /api/chat and read the server-sent events.
 * Event shapes mirror src/regqa/api/chat.py.
 */

import type { AskResponse, SourceCitation } from "./types";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

type ChatEvent =
  | { type: "status"; message: string }
  | { type: "sources"; sources: SourceCitation[]; retrieval: string; language: string }
  | { type: "token"; text: string }
  | { type: "done"; answer_text: string; cited: number[]; abstained: boolean; model: string; latency_s: number;
      notice?: string; numbers?: NumberCheck }
  | { type: "error"; code: string; message: string };

/** The server's limits (ChatRequest in chat.py). */
const MAX_TURNS = 6;
const MAX_TURN_CHARS = 4000;
const OFFLINE = "Server belum bisa dihubungi. Pastikan backend berjalan, lalu coba lagi.";

/** Numbers in the answer compared with the cited passages. */
export interface NumberCheck {
  checked: number;
  unsupported: string[];
}

export interface LiveAnswer extends AskResponse {
  numbers?: NumberCheck;
}

export interface LiveProgress {
  text: string;
  sources: SourceCitation[];
  status?: string;
}

async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      if (block.startsWith("data: ")) yield JSON.parse(block.slice(6)) as ChatEvent;
    }
    if (done) return;
  }
}

/** Ask the live engine. If only the model fails, the passages found are still returned as "evidence". */
export async function askLive(
  question: string,
  history: ChatTurn[],
  onProgress: (progress: LiveProgress) => void,
  signal?: AbortSignal,
): Promise<LiveAnswer> {
  const response = await fetch("/api/chat", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      history: history.slice(-MAX_TURNS).map((t) => ({ ...t, content: t.content.slice(0, MAX_TURN_CHARS) })),
    }),
  }).catch(() => null);
  if (!response?.ok || !response.body) {
    throw new Error(response?.status === 422 ? "Pertanyaan terlalu panjang. Ringkas sampai 1.000 karakter." : OFFLINE);
  }

  const progress: LiveProgress = { text: "", sources: [] };
  const base: AskResponse = {
    question, model: "", precision: "", mode: "live", answer_text: "", cited_sources: [], abstained: false,
    format_ok: true, tokens_in: 0, tokens_out: 0, latency_s: 0, peak_vram_mb: null, raw_output: "", error: null,
  };
  try {
    for await (const event of readEvents(response.body)) {
      if (event.type === "status") progress.status = event.message;
      else if (event.type === "sources") progress.sources = event.sources;
      else if (event.type === "token") progress.text += event.text;
      else if (event.type === "done") {
        return {
          ...base,
          // A greeting or a question about something else: no book was opened, no model asked.
          mode: event.notice ? "notice" : "live",
          numbers: event.numbers,
          model: event.model,
          answer_text: event.answer_text,
          cited_sources: progress.sources.filter((s) => event.cited.includes(s.passage_idx)),
          abstained: event.abstained,
          format_ok: event.abstained || event.cited.length > 0,
          latency_s: event.latency_s,
        };
      } else if (progress.sources.length) {
        return {
          ...base,
          mode: "evidence",
          cited_sources: progress.sources.slice(0, 3),
          error: { code: event.code, message: event.message, details: {} },
        };
      } else throw new Error(event.message);
      onProgress({ ...progress });
    }
  } catch (error) {
    // Reading a dropped connection fails with a TypeError in every browser.
    throw error instanceof TypeError ? new Error(OFFLINE) : error;
  }
  throw new Error("Jawaban terputus sebelum selesai. Coba lagi.");
}
