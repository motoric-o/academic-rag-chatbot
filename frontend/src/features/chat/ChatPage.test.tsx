/**
 * Tests for the ChatPage component (Member D).
 * Tests against mock data (no backend needed).
 */
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { setUseMock } from "../../api/client";
import { W4 } from "../../data/week4";
import * as sourceTrail from "@/lib/sourceTrail";
import { ChatPage } from "./ChatPage";

describe("ChatPage", () => {
  it("renders the question input and Ask button", async () => {
    render(<ChatPage />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(
      screen.getByPlaceholderText(/Type your question/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Ask")).toBeInTheDocument();
  });

  it("shows model and precision selectors", async () => {
    render(<ChatPage />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(screen.getByText("Model:")).toBeInTheDocument();
    expect(screen.getByText("Precision:")).toBeInTheDocument();
  });

  it("opens at the last or first model using the respective arrow key", async () => {
    render(<ChatPage />);
    const picker = await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    fireEvent.keyDown(picker, { key: "ArrowUp" });
    expect(picker).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option").at(-1)!.id);
    fireEvent.keyDown(picker, { key: "Escape" });
    fireEvent.keyDown(picker, { key: "ArrowDown" });
    expect(picker).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0].id);
  });

  it("shows replay mode badge by default", async () => {
    render(<ChatPage />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(screen.getByText("replay")).toBeInTheDocument();
  });

  it("shows empty state prompt when no messages", async () => {
    render(<ChatPage />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(
      screen.getByText(/Ask a question about academic regulations/i),
    ).toBeInTheDocument();
  });

  it("disables Ask button when input is empty", async () => {
    render(<ChatPage />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    const askBtn = screen.getByText("Ask");
    expect(askBtn).toBeDisabled();
  });

  it("keeps the section link available if the PDF line index fails to load", async () => {
    const locator = vi.spyOn(sourceTrail, "loadSourceLocator").mockRejectedValueOnce(new Error("offline"));
    try {
      render(<ChatPage />);
      await screen.findByRole("combobox", { name: /Model: Qwen3/ });
      fireEvent.change(screen.getByRole("textbox"), { target: { value: "How long is academic leave?" } });
      fireEvent.click(screen.getByText("Ask"));
      expect(await screen.findByText(/lokasi baris tidak tersedia/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Buka pasal lengkap" })).toBeEnabled();
    } finally {
      locator.mockRestore();
    }
  });

  it("labels offline handbook answers without attributing them to a model", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    setUseMock(false);
    try {
      render(<ChatPage />);
      await screen.findByRole("combobox", { name: /Model: Qwen3/ });
      fireEvent.change(screen.getByRole("textbox"), { target: { value: W4.questions[0].question } });
      fireEvent.click(screen.getByText("Ask"));
      expect(await screen.findByText(/Buku panduan lokal/)).toBeInTheDocument();
      expect(screen.queryByText(/Hasil uji test_/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/in \/ .* out/)).not.toBeInTheDocument();
    } finally {
      setUseMock(true);
      vi.unstubAllGlobals();
    }
  });

  it("enables Ask button when text is typed and submits question", async () => {
    render(<ChatPage />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    const input = screen.getByPlaceholderText(/Type your question/i);
    const askBtn = screen.getByText("Ask");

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
