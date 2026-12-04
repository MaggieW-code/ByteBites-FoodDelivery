// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { Card } from "../Card";

afterEach(cleanup);

describe("Card", () => {
  it("renders a div by default", () => {
    render(<Card data-testid="card">Menu</Card>);

    expect(screen.getByTestId("card").tagName).toBe("DIV");
  });

  it("renders the element given in `as` and keeps its attributes", () => {
    render(<Card as="section" aria-label="Your details">Details</Card>);

    expect(screen.getByRole("region", { name: "Your details" }).tagName).toBe("SECTION");
  });
});
