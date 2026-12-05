import { describe, it, expect } from "vitest";
import { formatPrice } from "../formatPrice";

describe("formatPrice", () => {
  it("formats a backend price string as Canadian dollars", () => {
    expect(formatPrice("12.50", "CAD")).toBe("$12.50");
  });

  it("always shows two decimals", () => {
    expect(formatPrice("4.5", "CAD")).toBe("$4.50");
    expect(formatPrice("10", "CAD")).toBe("$10.00");
  });

  it("marks a foreign currency", () => {
    expect(formatPrice("9.00", "USD")).toBe("US$9.00");
  });
});
