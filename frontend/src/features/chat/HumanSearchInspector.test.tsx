import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HumanSearchInspector } from "./HumanSearchInspector";

describe("HumanSearchInspector", () => {
  it("does not render when isOpen is false", () => {
    const { container } = render(
      <HumanSearchInspector
        isOpen={false}
        onClose={vi.fn()}
        onSelectQuestion={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders scenarios and granular tabs when open", () => {
    render(
      <HumanSearchInspector
        isOpen={true}
        onClose={vi.fn()}
        onSelectQuestion={vi.fn()}
      />,
    );

    expect(screen.getByText(/Human Evidence Search/i)).toBeInTheDocument();
    // Granularity tabs are now icon + label segments (emoji prefixes removed).
    expect(screen.getByRole("button", { name: "Paragraf" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kata Kunci" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kalimat" })).toBeInTheDocument();
  });

  it("calls onSelectQuestion when 'Tanyakan ke Chat' is clicked", () => {
    const onSelectQuestion = vi.fn();
    render(
      <HumanSearchInspector
        isOpen={true}
        onClose={vi.fn()}
        onSelectQuestion={onSelectQuestion}
      />,
    );

    const askBtn = screen.getByText(/Tanyakan ke Chat/i);
    fireEvent.click(askBtn);
    expect(onSelectQuestion).toHaveBeenCalled();
  });
});
