import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuestionsPage } from "./QuestionsPage";

describe("QuestionsPage", () => {
  it("renders progress counts, key facts, gold spans, and filters", async () => {
    render(<QuestionsPage />);

    await waitFor(() => {
      expect(screen.getByText("Bank soal")).toBeInTheDocument();
    });

    expect(screen.getByText(/Latihan 2 dari 40 soal/)).toBeInTheDocument();
    expect(screen.getByText(/Kode dev_c_01/)).toBeInTheDocument();
    expect(screen.getByText(/60 credit units \/ 60 credits \/ 60 SKS/)).toBeInTheDocument();
    expect(screen.getByText(/pasal 8\.1/)).toBeInTheDocument();

    // Filter by unanswerable
    fireEvent.click(screen.getByRole("button", { name: /Tidak dibahas di buku: 1/ }));
    expect(screen.queryByText(/Kode dev_c_01/)).not.toBeInTheDocument();
    expect(screen.getByText(/Kode dev_c_09/)).toBeInTheDocument();
  });
});
