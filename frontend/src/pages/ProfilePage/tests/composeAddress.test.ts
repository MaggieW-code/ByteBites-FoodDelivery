import { describe, it, expect } from "vitest";
import { composeAddress } from "../composeAddress";

describe("composeAddress", () => {
  it("joins street, city and postal code with commas", () => {
    expect(composeAddress({ street: "123 Main St", city: "Kelowna", postalCode: "V1Y 1A1" }))
      .toBe("123 Main St, Kelowna, V1Y 1A1");
  });

  it("trims spaces and upper-cases the postal code", () => {
    expect(composeAddress({ street: " 123 Main St ", city: " Kelowna", postalCode: "v1y 1a1 " }))
      .toBe("123 Main St, Kelowna, V1Y 1A1");
  });

  it("skips blank parts", () => {
    expect(composeAddress({ street: "123 Main St", city: "Kelowna", postalCode: "  " })).toBe("123 Main St, Kelowna");
  });

  it("is empty when every part is blank", () => {
    expect(composeAddress({ street: "", city: " ", postalCode: "" })).toBe("");
  });
});
