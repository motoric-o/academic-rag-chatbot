import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReviewPage } from "./ReviewPage";

describe("ReviewPage", () => {
  it("renders progress summary, filters, and inline diff for changed sections", async () => {
    render(<ReviewPage />);

    await waitFor(() => {
      expect(screen.getByText(/Bilingual Corpus Review/i)).toBeInTheDocument();
    });

    expect(screen.getAllByText(/§6\.1\.10/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Edited vs\. Draft/i)).toBeInTheDocument();
    expect(screen.getByText(/dan ->/)).toBeInTheDocument();

    // Switch to Side-by-Side mode
    fireEvent.click(screen.getByRole("button", { name: /Side-by-Side/i }));
    expect(screen.getByText(/English Draft/i)).toBeInTheDocument();
    expect(screen.getByText(/English Reviewed/i)).toBeInTheDocument();

    // Filter to Pending only
    fireEvent.click(screen.getByRole("button", { name: /^Pending$/i }));
    expect(screen.getByRole("heading", { name: /§8\.1/ })).toBeInTheDocument();
    expect(screen.queryByText(/§6\.1\.10/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filter sections"), { target: { value: "zzmissing" } });
    expect(screen.getByText(/No sections match/)).toBeInTheDocument();
  });
});
