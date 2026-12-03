import { describe, it, expect } from "vitest";
import { getTileTone, TILE_TONE_COUNT } from "../getTileTone";

describe("getTileTone", () => {
  it("gives the same cuisine the same tone every time", () => {
    expect(getTileTone("Japanese")).toBe(getTileTone("Japanese"));
  });

  it("ignores case and surrounding spaces", () => {
    expect(getTileTone("  japanese ")).toBe(getTileTone("Japanese"));
  });

  it("stays within the tone range", () => {
    for (const cuisine of ["", "American", "Japanese", "Mexican", "Indian", "Ethiopian"]) {
      const tone = getTileTone(cuisine);
      expect(tone).toBeGreaterThanOrEqual(0);
      expect(tone).toBeLessThan(TILE_TONE_COUNT);
    }
  });
});
