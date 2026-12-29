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
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    expect(
      screen.getByText(/Regulasi Akademik/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Untuk informasi saja/i),
    ).toBeInTheDocument();
  });

  it("shows Chat and Compare navigation tabs", async () => {
    render(<App />);
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    expect(screen.getByRole("button", { name: "Chat" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bandingkan" })).toBeInTheDocument();
  });

  it("defaults to chat page with Ask button", async () => {
    render(<App />);
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    expect(screen.getByText("Tanya")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(/Tulis pertanyaan/i),
    ).toBeInTheDocument();
  });

  it("switches to compare page when Compare tab is clicked", async () => {
    render(<App />);
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    fireEvent.click(screen.getByRole("button", { name: "Bandingkan" }));
    expect(await screen.findByRole("button", { name: /Qwen3 1\.7B/ })).toBeInTheDocument();
    expect(screen.getByText(/Perbandingan model/i)).toBeInTheDocument();
  });

  it("does not count unsubmitted scenarios as human ratings", async () => {
    render(<App />);
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    fireEvent.click(screen.getByRole("button", { name: "Evaluasi" }));
    expect(await screen.findByText("Belum ada penilaian")).toBeInTheDocument();
    expect(screen.queryByText("95%")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tidak ada di buku \(/ }));
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Durasi Cuti Akademik");
    expect(screen.getByText("Belum ada penilaian")).toBeInTheDocument();
  });

  it("retains a question draft and the selected experiment across navigation", async () => {
    render(<App />);
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    const draft = screen.getByRole("textbox", { name: "Pertanyaan" });
    fireEvent.change(draft, { target: { value: "Belum dikirim" } });
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    click("Hasil Uji");
    click("Antar model");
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
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    fireEvent.click(screen.getByRole("button", { name: "Bandingkan" }));
    fireEvent.click(screen.getByRole("button", { name: "Chat" }));
    await screen.findByRole("textbox", { name: "Pertanyaan" });
    expect(screen.getByText("Tanya")).toBeInTheDocument();
  });
});
