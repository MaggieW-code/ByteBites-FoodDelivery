import type { CreateMenuItemRequest, Menu, MenuItem, UpdateMenuItemRequest } from "../types/menu";
import { API_BASE_URL, request } from "./client";

const menuPath = (restaurantId: string) => `/restaurants/${encodeURIComponent(restaurantId)}/menu`;

export async function fetchMenu(restaurantId: string, signal?: AbortSignal): Promise<Menu> {
  const response = await fetch(`${API_BASE_URL}${menuPath(restaurantId)}`, { signal });
  if (response.status === 404) throw new Error("This restaurant is no longer available.");
  if (!response.ok) throw new Error("Unable to load the menu. Please try again.");
  return response.json();
}

export const createMenuItem = (restaurantId: string, item: CreateMenuItemRequest): Promise<MenuItem> =>
  request(menuPath(restaurantId), { isAuthenticated: true, method: "POST", body: JSON.stringify(item) });

export const updateMenuItem = (restaurantId: string, itemId: string, changes: UpdateMenuItemRequest): Promise<MenuItem> =>
  request(`${menuPath(restaurantId)}/${encodeURIComponent(itemId)}`, {
    isAuthenticated: true, method: "PATCH", body: JSON.stringify(changes),
  });
