import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ResultsPage } from "./ResultsPage";
import { W4, systemKeyFor, findTestQuestion } from "../../data/week4";

describe("ResultsPage (Week 4 test results)", () => {
  it("renders headline numbers straight from the generated bundle", () => {
    render(<ResultsPage />);
    expect(screen.getByText(/Hasil Uji 110 Soal/)).toBeInTheDocument();
    expect(W4.systems).toHaveLength(14);
    expect(W4.nPredictions).toBe(4620);
    // class counts per system add up to 330 predictions
    for (const s of W4.systems) {
      expect(Object.values(s.classes).reduce((a, b) => a + b, 0)).toBe(330);
    }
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

  it("maps API model/precision pairs to evaluated systems", () => {
    expect(systemKeyFor("qwen3-8b", "4-bit")).toBe("qwen3-8b-4bit");
    expect(systemKeyFor("qwen3-4b", "fp16")).toBe("qwen3-4b-fp16");
    expect(systemKeyFor("openai/gpt-oss-120b", "MXFP4")).toBe("gpt-oss-120b");
    expect(systemKeyFor("qwen/qwen3.8-27b", "4-bit")).toBe("qwen3.8-27b");
    expect(systemKeyFor("qwen3-0.6b", "8-bit")).toBeNull(); // never evaluated
    expect(findTestQuestion(W4.questions[3].question.toUpperCase())?.qid).toBe(W4.questions[3].qid);
  });
});
