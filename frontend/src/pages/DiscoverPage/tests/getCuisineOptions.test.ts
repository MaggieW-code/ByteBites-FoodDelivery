import { describe, it, expect } from "vitest";
import { getCuisineOptions } from "../getCuisineOptions";
import type { Restaurant } from "../../../types/restaurant";

const withCuisine = (cuisine: string): Restaurant => ({
  id: cuisine, name: cuisine, cuisine, rating: 4, address: "1 Main St", is_active: true,
});

describe("getCuisineOptions", () => {
  it("lists each cuisine once, sorted", () => {
    const restaurants = ["Mexican", "American", "Mexican", "Indian"].map(withCuisine);

    expect(getCuisineOptions(restaurants)).toEqual(["American", "Indian", "Mexican"]);
  });

  it("treats case and surrounding spaces as the same cuisine", () => {
    const restaurants = ["Japanese", " japanese "].map(withCuisine);

    expect(getCuisineOptions(restaurants)).toHaveLength(1);
  });

  it("skips blank cuisines", () => {
    expect(getCuisineOptions(["  ", "Thai"].map(withCuisine))).toEqual(["Thai"]);
  });

  it("returns nothing for no restaurants", () => {
    expect(getCuisineOptions([])).toEqual([]);
  });
});
