import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResultsPage } from "./ResultsPage";
import { questionId } from "../../data/questionText";
import { MARK_LABEL, W4, findTestQuestion, markOf, systemKeyFor } from "../../data/week4";

describe("ResultsPage (Week 4 test results)", () => {
  it("renders headline numbers straight from the generated bundle", () => {
    render(<ResultsPage />);
    expect(screen.getByText(/dari 110 soal dijawab benar oleh Qwen3.8 27B/)).toBeInTheDocument();
    expect(W4.systems).toHaveLength(14);
    expect(W4.nPredictions).toBe(4620);
    // class counts per system add up to 330 predictions
    for (const s of W4.systems) {
      expect(Object.values(s.classes).reduce((a, b) => a + b, 0)).toBe(330);
    }
  });

  it("refills the field for another model, opens a sheet and returns to it", async () => {
    render(<ResultsPage />);
    const right = (key: string) => W4.questions.filter((q) => markOf(q, key) === "benar").length;
    expect(screen.getByRole("status")).toHaveTextContent(`${right("qwen3.8-27b")} dari 110`);
    fireEvent.click(screen.getByRole("button", { name: /^GPT-OSS 20B, / }));
    expect(screen.getByRole("status")).toHaveTextContent(`${right("gpt-oss-20b")} dari 110`);

    const q = W4.questions.find((x) => x.type === "factual")!;
    const sheet = screen.getByRole("button", { name: `${q.question} ${MARK_LABEL[markOf(q, "gpt-oss-20b")]}` });
    fireEvent.click(sheet);
    const dialog = screen.getByRole("dialog", { name: "Isi soal" });
    expect(dialog).toHaveTextContent(q.gold);
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sheet).toHaveFocus();
  });

  it("carries the same 110 sheets to every lens and says what each one shows", () => {
    render(<ResultsPage />);
    const sheets = () => document.querySelectorAll("button[data-qid]").length;
    fireEvent.click(screen.getByRole("button", { name: "Salahnya di mana" }));
    expect(sheets()).toBe(110);
    const inBook = W4.questions.filter((q) => q.answerable);
    expect(screen.getByText(new RegExp(`ditemukan untuk ${inBook.filter((q) => q.evidence).length} dari ${inBook.length} soal`))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Soal tersulit" }));
    expect(sheets()).toBe(110);
    expect(W4.questions.filter((q) => !questionId(q.qid))).toHaveLength(0);
  });

  it("switches to the per-question matrix and opens a question in chat", () => {
    const onAsk = vi.fn();
    render(<ResultsPage onAsk={onAsk} />);
    fireEvent.click(screen.getByRole("button", { name: /Per Soal/ }));
    expect(screen.getByText("110 soal")).toBeInTheDocument();
    const firstChat = screen.getAllByTitle(/Buka jawaban .* di Chat/)[0];
    fireEvent.click(firstChat);
    expect(onAsk).toHaveBeenCalledWith(expect.objectContaining({ question: W4.questions[0].question }));
  });

  it("keeps the metrics in their own region while switching scenarios by keyboard", () => {
    render(<ResultsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Antar model" }));
    const first = screen.getByRole("button", { name: /E1 · Parameter/ });
    const table = screen.getByRole("region", { name: "Tabel perbandingan model" });
    expect(table.querySelectorAll("th")).toHaveLength(10);
    expect(table.querySelectorAll("tbody tr")).toHaveLength(8);
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: /E2 · Kuantisasi/ })).toHaveFocus();
    expect(table.querySelectorAll("tbody tr")).toHaveLength(11);
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(screen.getByRole("img", { name: "Grafik efisiensi" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Tabel perbandingan model" })).toBeNull();
  });

  it("links the chart readout and the corresponding table row", () => {
    render(<ResultsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Antar model" }));
    const picker = screen.getByLabelText("Konfigurasi pada grafik");
    fireEvent.change(picker, { target: { value: "qwen3-4b-4bit" } });
    const row = screen.getByRole("button", { name: "Qwen3 4B 4-bit" });
    expect(row).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Strict 61.8%");
    fireEvent.click(screen.getByRole("button", { name: "Qwen3 8B fp16" }));
    expect(picker).toHaveValue("qwen3-8b-fp16");
    expect(screen.getByRole("status")).toHaveTextContent("Strict 72.7%");
    expect(row).toHaveAttribute("aria-pressed", "false");
  });

  it("maps API model/precision pairs to evaluated systems", () => {
    expect(systemKeyFor("qwen3-8b", "4-bit")).toBe("qwen3-8b-4bit");
    expect(systemKeyFor("qwen3-4b", "fp16")).toBe("qwen3-4b-fp16");
    expect(systemKeyFor("openai/gpt-oss-120b", "MXFP4")).toBe("gpt-oss-120b");
    expect(systemKeyFor("qwen/qwen3.8-27b", "4-bit")).toBe("qwen3.8-27b");
    expect(systemKeyFor("qwen3-0.6b", "8-bit")).toBeNull(); // never evaluated
    expect(findTestQuestion(W4.questions[3].question.toUpperCase())?.qid).toBe(W4.questions[3].qid);
  });
});
