import type { Menu } from "../types/menu";
import { API_BASE_URL } from "./client";

export async function fetchMenu(restaurantId: string, signal?: AbortSignal): Promise<Menu> {
  const response = await fetch(
    `${API_BASE_URL}/restaurants/${encodeURIComponent(restaurantId)}/menu`,
    { signal },
  );
  if (response.status === 404) throw new Error("This restaurant is no longer available.");
  if (!response.ok) throw new Error("Unable to load the menu. Please try again.");
  return response.json();
}
