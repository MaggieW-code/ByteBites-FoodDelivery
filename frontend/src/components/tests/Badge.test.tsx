// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { Badge } from "../Badge";

afterEach(cleanup);

describe("Badge", () => {
  it("shows its text", () => {
    render(<Badge>Sold out</Badge>);

    expect(screen.getByText("Sold out")).toBeTruthy();
  });

  it("adds a dot hidden from screen readers for the success tone", () => {
    const { container } = render(<Badge tone="success">Open</Badge>);

    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it("has no dot for other tones", () => {
    const { container } = render(<Badge tone="neutral">Sold out</Badge>);

    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});
