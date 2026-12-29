/**
 * Tests for the ChatPage component (Member D).
 * Tests against mock data (no backend needed).
 */
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setUseMock } from "../../api/client";
import * as sourceTrail from "@/lib/sourceTrail";
import { ChatPage } from "./ChatPage";

/** The recorded answers of the experiment sit behind their own switch. */
function renderRecorded() {
  render(<ChatPage />);
  fireEvent.click(screen.getByRole("button", { name: "Rekaman uji" }));
}

function ask(question: string) {
  fireEvent.change(screen.getByRole("textbox"), { target: { value: question } });
  fireEvent.click(screen.getByText("Tanya"));
}

const SOURCE = { passage_idx: 1, section_id: "8.4", chapter: "Bab 8, hlm. 68", article: "Bimbingan KP", text: "minimal 8 kali" };
const FOUND = { type: "sources", sources: [SOURCE], retrieval: "hybrid", language: "id" };

function stubStream(...answers: object[][]) {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => {
    if (url !== "/api/chat") return new Response(null, { status: 503 }); // the page desk
    const text = (answers.shift() ?? []).map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
    const bytes = new TextEncoder().encode(text);
    // Split in the middle of an event, as a real connection does.
    return new Response(new ReadableStream({
      start(c) { c.enqueue(bytes.slice(0, 25)); c.enqueue(bytes.slice(25)); c.close(); },
    }));
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("ChatPage", () => {
  afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });

  it("answers live, cites the section and remembers the previous turn", async () => {
    const done = { type: "done", cited: [1], abstained: false, model: "qwen/qwen3.8-27b", latency_s: 1.2 };
    const fetch = stubStream(
      [FOUND, { type: "token", text: "Minimal 8 kali [1]." }, { ...done, answer_text: "Minimal 8 kali [1]." }],
      [FOUND, { ...done, answer_text: "Turun satu grade [1]." }],
    );
    render(<ChatPage />);
    ask("Berapa kali bimbingan KP?");
    expect(await screen.findByText(/1,2 detik|1\.2 detik/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sumber 1" })).toBeInTheDocument();
    ask("Kalau kurang gimana?");
    expect(await screen.findByText(/Turun satu/)).toBeInTheDocument();
    expect(JSON.parse(String(fetch.mock.calls.filter(([url]) => url === "/api/chat")[1][1]?.body)).history).toEqual([
      { role: "user", content: "Berapa kali bimbingan KP?" },
      { role: "assistant", content: "Minimal 8 kali [1]." },
    ]);
  });

  it("shows the passages it found when no model is connected", async () => {
    stubStream([FOUND, { type: "error", code: "MODEL_NOT_CONFIGURED", message: "Model belum tersambung." }]);
    render(<ChatPage />);
    ask("Berapa kali bimbingan KP?");
    expect(await screen.findByText("Bagian buku panduan yang paling dekat")).toBeInTheDocument();
    expect(screen.getByText("Model belum tersambung.")).toBeInTheDocument();
    expect(screen.queryByText(/Dijawab dari buku panduan/)).not.toBeInTheDocument();
  });

  it("fills a suggested question with Tab and answers it by quoting the handbook", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5); // keeps the written order: the fourth is suggested
    const source = { ...SOURCE, section_id: "8.6" };
    stubStream([{ ...FOUND, sources: [source] }, { type: "error", code: "MODEL_NOT_CONFIGURED", message: "Model belum tersambung." }]);
    render(<ChatPage />);
    const stage = screen.getByRole("textbox").closest("[data-desk]");
    expect(stage).toHaveAttribute("data-desk", "closed");
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Tab" });
    expect(screen.getByRole("textbox")).toHaveValue("Berapa lama sidang Kerja Praktik dan siapa pesertanya?");
    fireEvent.click(screen.getByText("Tanya"));
    expect(await screen.findByText(/dikutip kata demi kata/)).toBeInTheDocument();
    expect(stage).toHaveAttribute("data-desk", "open");
    expect(screen.getAllByRole("button", { name: "Sumber 1" })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Tutup buku" }));
    expect(stage).toHaveAttribute("data-desk", "closed");
    vi.restoreAllMocks();
  });

  it("lets Tab leave the box after Escape hides the suggestion", () => {
    render(<ChatPage />);
    const box = screen.getByRole("textbox");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(fireEvent.keyDown(box, { key: "Tab" })).toBe(true);
    expect(box).toHaveValue("");
  });

  const DONE = { type: "done", cited: [1], abstained: false, model: "gpt", latency_s: 1.2, answer_text: "Minimal 9 kali [1]." };

  it("answers a greeting without opening the books or adding it to the memory", async () => {
    const fetch = stubStream(
      [{ ...DONE, notice: "greeting", cited: [], answer_text: "Halo! Mau tanya apa?" }],
      [FOUND, DONE],
    );
    render(<ChatPage />);
    ask("halo");
    expect(await screen.findByText("Halo! Mau tanya apa?")).toBeInTheDocument();
    expect(screen.getByRole("textbox").closest("[data-desk]")).toHaveAttribute("data-desk", "closed");
    ask("Berapa kali bimbingan KP?");
    await screen.findByText(/Minimal 9/);
    expect(JSON.parse(String(fetch.mock.calls.filter(([url]) => url === "/api/chat")[1][1]?.body)).history).toEqual([]);
  });

  it("warns when a number is not in the cited passage", async () => {
    stubStream([FOUND, { ...DONE, numbers: { checked: 1, unsupported: ["9"] } }]);
    render(<ChatPage />);
    ask("Berapa kali bimbingan KP?");
    expect(await screen.findByText(/Angka 9 tidak ada di bagian yang dikutip/)).toBeInTheDocument();
  });

  it("keeps a rejected key visible under a quoted example", async () => {
    stubStream([FOUND, { type: "error", code: "KEY_REJECTED", message: "Kunci model ditolak." }]);
    render(<ChatPage />);
    ask("Berapa kali bimbingan Kerja Praktik dalam satu semester?");
    expect(await screen.findByText(/dikutip kata demi kata/)).toBeInTheDocument();
    expect(screen.getByText("Kunci model ditolak.")).toBeInTheDocument();
  });

  it("stops a running answer", async () => {
    vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) => new Promise((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("stop", "AbortError")));
    })));
    render(<ChatPage />);
    ask("Berapa kali bimbingan KP?");
    fireEvent.click(await screen.findByRole("button", { name: "Berhenti" }));
    expect(await screen.findByText("Pencarian dihentikan.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tanya" })).toBeInTheDocument();
  });

  it("keeps the conversation after a reload until a new one is started", async () => {
    stubStream([FOUND, DONE]);
    const { unmount } = render(<ChatPage />);
    ask("Berapa kali bimbingan KP?");
    await screen.findByText(/Minimal 9/);
    await waitFor(() => expect(sessionStorage.getItem("chat")).toContain("Minimal 9"));
    unmount();
    render(<ChatPage />);
    expect(screen.getByText(/Minimal 9/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Obrolan baru" })[0]); // the other is for phones
    expect(screen.queryByText(/Minimal 9/)).not.toBeInTheDocument();
  });

  it("offers a next question from the same section and asks it at once", async () => {
    stubStream([FOUND, DONE], [FOUND, { ...DONE, answer_text: "Jawaban kedua [1]." }]);
    render(<ChatPage />);
    ask("Kalau bimbingan kurang?");
    fireEvent.click(await screen.findByRole("button", { name: "Berapa kali bimbingan Kerja Praktik dalam satu semester?" }));
    expect(await screen.findByText(/Jawaban/)).toBeInTheDocument();
  });

  it("does not present a cut-off stream as a complete answer", async () => {
    stubStream([FOUND, { type: "token", text: "Minimal" }]);
    render(<ChatPage />);
    ask("Berapa kali bimbingan KP?");
    expect(await screen.findByText(/Jawaban terputus/)).toBeInTheDocument();
  });

  it("renders the question input and Ask button", async () => {
    renderRecorded();
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(
      screen.getByPlaceholderText(/Tulis pertanyaan/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Tanya")).toBeInTheDocument();
  });

  it("shows model and precision selectors", async () => {
    renderRecorded();
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(screen.getByText("Model:")).toBeInTheDocument();
    expect(screen.getByText("Versi:")).toBeInTheDocument();
  });

  it("opens at the last or first model using the respective arrow key", async () => {
    renderRecorded();
    const picker = await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    fireEvent.keyDown(picker, { key: "ArrowUp" });
    expect(picker).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option").at(-1)!.id);
    fireEvent.keyDown(picker, { key: "Escape" });
    fireEvent.keyDown(picker, { key: "ArrowDown" });
    expect(picker).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0].id);
  });

  it("says that the answers are recordings", async () => {
    renderRecorded();
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(screen.getByRole("button", { name: "Rekaman uji" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows empty state prompt when no messages", async () => {
    renderRecorded();
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(
      screen.getByText(/Tanya peraturan akademik/i),
    ).toBeInTheDocument();
  });

  it("disables Ask button when input is empty", async () => {
    renderRecorded();
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    const askBtn = screen.getByText("Tanya");
    expect(askBtn).toBeDisabled();
  });

  it("keeps the section link available if the PDF line index fails to load", async () => {
    const locator = vi.spyOn(sourceTrail, "loadSourceLocator").mockRejectedValueOnce(new Error("offline"));
    try {
      renderRecorded();
      await screen.findByRole("combobox", { name: /Model: Qwen3/ });
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "How long is academic leave?" } });
      fireEvent.click(screen.getByText("Tanya"));
      expect(await screen.findByRole("button", { name: "Buka pasal lengkap" })).toBeEnabled();
    } finally {
      locator.mockRestore();
    }
  });

  it("reports an unreachable server instead of inventing an answer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    setUseMock(false);
    try {
      render(<ChatPage />);
      ask("Berapa SKS untuk Kerja Praktik?");
      expect(await screen.findByText(/Server belum bisa dihubungi/)).toBeInTheDocument();
    } finally {
      setUseMock(true);
    }
  });

  it("enables Ask button when text is typed and submits question", async () => {
    renderRecorded();
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    const input = screen.getByPlaceholderText(/Tulis pertanyaan/i);
    const askBtn = screen.getByText("Tanya");

    fireEvent.change(input, { target: { value: "How long is academic leave?" } });
    expect(askBtn).not.toBeDisabled();

    fireEvent.click(askBtn);

    // Should show user message
    expect(screen.getByText("How long is academic leave?")).toBeInTheDocument();

    // Input should be cleared
    expect((input as HTMLInputElement).value).toBe("");

    // Wait for mock response to resolve
    await waitFor(
      () => {
        expect(
          screen.getByText(/Students may take up to three consecutive terms/i),
        ).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });
});
