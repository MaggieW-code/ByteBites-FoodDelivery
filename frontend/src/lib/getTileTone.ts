export const TILE_TONE_COUNT = 4;

/** A stable tile colour index (0 to TILE_TONE_COUNT - 1) for a cuisine, ignoring case and spaces. */
export function getTileTone(cuisine: string): number {
  let hash = 0;
  for (const character of cuisine.trim().toLowerCase()) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash % TILE_TONE_COUNT;
}
