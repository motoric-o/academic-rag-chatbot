import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuestionsPage } from "./QuestionsPage";

describe("QuestionsPage", () => {
  it("renders progress counts, key facts, gold spans, and filters", async () => {
    render(<QuestionsPage />);

    await waitFor(() => {
      expect(screen.getByText(/Eval Questions/i)).toBeInTheDocument();
    });

    expect(screen.getByText("Dev: 2/40")).toBeInTheDocument();
    expect(screen.getByText("dev_c_01")).toBeInTheDocument();
    expect(screen.getByText(/60 credit units \/ 60 credits \/ 60 SKS/)).toBeInTheDocument();
    expect(screen.getByText("§8.1")).toBeInTheDocument();

    // Filter by unanswerable
    fireEvent.click(screen.getByRole("button", { name: /unanswerable: 1/i }));
    expect(screen.queryByText("dev_c_01")).not.toBeInTheDocument();
    expect(screen.getByText("dev_c_09")).toBeInTheDocument();
  });
});
