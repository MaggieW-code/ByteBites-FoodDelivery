import type { Restaurant } from "../../types/restaurant";

/** Each cuisine once (case-insensitive, trimmed), sorted alphabetically. */
export function getCuisineOptions(restaurants: Restaurant[]): string[] {
  const optionsByKey = new Map<string, string>();
  for (const restaurant of restaurants) {
    const label = restaurant.cuisine.trim();
    if (label) optionsByKey.set(label.toLowerCase(), label);
  }
  return [...optionsByKey.values()].sort((first, second) => first.localeCompare(second));
}
