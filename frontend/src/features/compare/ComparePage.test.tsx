import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as client from "../../api/client";
import * as compareClient from "./compareClient";
import { describe, expect, it, vi } from "vitest";
import { ComparePage } from "./ComparePage";
import { W4 } from "../../data/week4";
import { questionId } from "../../data/questionText";

describe("ComparePage", () => {
  it("renders heading, model selector, and enforces 2-3 model selection", async () => {
    render(<ComparePage />);

    expect(screen.getByText(/Perbandingan model/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Pilih 2–3 model \(2\/3 terpilih\)/i)).toBeInTheDocument();
    });

    // Adding a 3rd model should succeed
    const thirdBtn = screen.getByRole("button", { name: /Qwen3 1\.7B/i });
    fireEvent.click(thirdBtn);
    expect(screen.getByText(/Pilih 2–3 model \(3\/3 terpilih\)/i)).toBeInTheDocument();

    // 4th unselected model should be disabled
    const fourthBtn = screen.getByRole("button", { name: /Qwen3 8B/i });
    expect(fourthBtn).toBeDisabled();
  });

  it("restores two valid selections when the server reconnects", async () => {
    const catalog = vi.spyOn(client, "getModels").mockResolvedValueOnce([]);
    try {
      render(<ComparePage />);
      fireEvent.click(await screen.findByText("Muat ulang daftar model"));
      await screen.findByRole("button", { name: /Qwen3 1.7B/ });
      expect(screen.getByText(/2\/3 terpilih/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Bandingkan" })).toBeEnabled();
    } finally {
      catalog.mockRestore();
    }
  });

  it("runs comparison and renders grounded answers, citations, and telemetry", async () => {
    render(<ComparePage />);
    await waitFor(() => {
      expect(screen.getByText(/Pilih 2–3 model/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Bandingkan$/i }));

    await waitFor(() => {
      expect(screen.getAllByText("Menjawab").length).toBe(2);
    });
    expect(screen.getByText(/Telemetri perbandingan/i)).toBeInTheDocument();
    expect(screen.getByText(/Replay \(canned fixture\)/i)).toBeInTheDocument();
  });

  it("keeps the answers on screen, under their own question, until new ones arrive", async () => {
    render(<ComparePage />);
    await screen.findByRole("button", { name: /Qwen3 1.7B/ });
    const compare = screen.getByRole("button", { name: "Bandingkan" });
    const input = screen.getByLabelText("Pertanyaan untuk dibandingkan");
    const asked = W4.questions.find((q) => q.question === (input as HTMLInputElement).value)!;
    fireEvent.click(compare);
    fireEvent.change(input, { target: { value: "A different question" } });
    expect(await screen.findAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: questionId(asked.qid) })).toBeInTheDocument();
    expect(screen.queryByText("A different question")).toBeNull();

    const calls = vi.spyOn(compareClient, "compareModels");
    try {
      fireEvent.click(compare);
      expect(screen.getAllByRole("article")).toHaveLength(2); // never empty in between
      expect(await screen.findByRole("heading", { name: "A different question" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Qwen3 1.7B/ }));
      expect(screen.getAllByRole("article")).toHaveLength(2);
      await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(3));
      fireEvent.click(screen.getByRole("button", { name: "Hemat" }));
      await waitFor(() => expect(calls).toHaveBeenLastCalledWith(expect.objectContaining({ precision: "8-bit", question: "A different question" })));
      expect(screen.getAllByRole("article")).toHaveLength(3);
    } finally {
      calls.mockRestore();
    }
  });

  it("distinguishes abstention (NOT_FOUND), format failure, and service errors", async () => {
    render(<ComparePage />);
    await waitFor(() => {
      expect(screen.getByText(/Pilih 2–3 model/i)).toBeInTheDocument();
    });

    const input = screen.getByLabelText("Pertanyaan untuk dibandingkan");

    // 1. Abstention
    fireEvent.change(input, { target: { value: "What is the fee for leave?" } });
    fireEvent.click(screen.getByRole("button", { name: /^Bandingkan$/i }));
    await waitFor(() => {
      expect(screen.getAllByText("Tidak menemukan jawaban").length).toBe(2);
    });

    // 2. Format failure
    fireEvent.change(input, { target: { value: "Check format output" } });
    fireEvent.click(screen.getByRole("button", { name: /^Bandingkan$/i }));
    await waitFor(() => {
      expect(screen.getByText("Jawaban tidak menyebut pasal")).toBeInTheDocument();
    });

    // 3. Service error
    fireEvent.change(input, { target: { value: "Trigger quota error" } });
    fireEvent.click(screen.getByRole("button", { name: /^Bandingkan$/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/QUOTA_EXHAUSTED/).length).toBeGreaterThanOrEqual(1);
    });
  });
});
