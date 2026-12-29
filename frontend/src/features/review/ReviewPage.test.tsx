import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReviewPage } from "./ReviewPage";
import { flowText } from "./flowText";

describe("ReviewPage", () => {
  it("shows the changed words, filters the list and unlocks approval", async () => {
    render(<ReviewPage />);
    expect(await screen.findByRole("heading", { name: /pasal sudah dicocokkan/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Lembar 6\.1\.10,/ }));
    expect(screen.getByText(/perubahan dari draf/)).toBeInTheDocument();

    const approve = screen.getByRole("button", { name: "Sudah sesuai" });
    expect(approve).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Diperiksa oleh"), { target: { value: "B" } });
    expect(approve).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Tiga versi" }));
    expect(screen.getByText("Draf terjemahan")).toBeInTheDocument();
    expect(screen.getByText("Terjemahan akhir")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Belum" }));
    expect(screen.getByText(/Pasal 8\.1/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Cari pasal"), { target: { value: "zzmissing" } });
    expect(screen.getByText("Tidak ada pasal yang cocok.")).toBeInTheDocument();
  });

  it("joins lines the PDF broke, but keeps lists", () => {
    expect(flowText("Mata kuliah dibagi menjadi dua bagian yaitu\nmata kuliah wajib.\n1. Satu\n2. Dua"))
      .toBe("Mata kuliah dibagi menjadi dua bagian yaitu mata kuliah wajib.\n1. Satu\n2. Dua");
  });
});
