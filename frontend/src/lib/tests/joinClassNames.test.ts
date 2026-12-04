import { describe, it, expect } from "vitest";
import { joinClassNames } from "../joinClassNames";

describe("joinClassNames", () => {
  it("joins the names with spaces", () => {
    expect(joinClassNames("button", "primary")).toBe("button primary");
  });

  it("skips empty, false, null and undefined", () => {
    expect(joinClassNames("button", "", false, null, undefined, "wide")).toBe("button wide");
  });

  it("returns an empty string when nothing is set", () => {
    expect(joinClassNames(undefined, false)).toBe("");
  });
});
