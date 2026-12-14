/**
 * Tests for the App shell (Member D).
 * Verifies: title, disclaimer, navigation tabs, default page.
 */
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("App shell", () => {
  it("renders title and regulation disclaimer", async () => {
    render(<App />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(
      screen.getByText(/Academic Regulation QA — Model Scaling/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Informational only/i),
    ).toBeInTheDocument();
  });

  it("shows Chat and Compare navigation tabs", async () => {
    render(<App />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(screen.getByRole("button", { name: "Chat" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Compare" })).toBeInTheDocument();
  });

  it("defaults to chat page with Ask button", async () => {
    render(<App />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(screen.getByText("Ask")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Type your question/i),
    ).toBeInTheDocument();
  });

  it("switches to compare page when Compare tab is clicked", async () => {
    render(<App />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    expect(await screen.findByRole("button", { name: /Qwen3 1\.7B/ })).toBeInTheDocument();
    expect(screen.getByText(/Model Compare/i)).toBeInTheDocument();
  });

  it("does not count unsubmitted scenarios as human ratings", async () => {
    render(<App />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    fireEvent.click(screen.getByRole("button", { name: "Evaluasi" }));
    expect(await screen.findByText("Belum ada penilaian")).toBeInTheDocument();
    expect(screen.queryByText("95%")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Unanswerable \(/ }));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Guardrail");
    expect(screen.getByText("Belum ada penilaian")).toBeInTheDocument();
  });

  it("retains a question draft and the selected experiment across navigation", async () => {
    render(<App />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    const draft = screen.getByRole("textbox", { name: "Pertanyaan" });
    fireEvent.change(draft, { target: { value: "Belum dikirim" } });
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Hasil Uji");
    click("Perbandingan Model");
    click("E2 · Kuantisasi");
    expect(screen.queryByRole("textbox", { name: "Pertanyaan" })).toBeNull();
    click("Chat");
    expect(draft).toBeVisible();
    expect(draft).toHaveValue("Belum dikirim");
    click("Hasil Uji");
    expect(screen.getByRole("button", { name: "E2 · Kuantisasi" })).toHaveAttribute("aria-pressed", "true");
  });

  it("switches back to chat page when Chat tab is clicked", async () => {
    render(<App />);
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    fireEvent.click(screen.getByRole("button", { name: "Compare" }));
    fireEvent.click(screen.getByRole("button", { name: "Chat" }));
    await screen.findByRole("combobox", { name: /Model: Qwen3/ });
    expect(screen.getByText("Ask")).toBeInTheDocument();
  });
});
