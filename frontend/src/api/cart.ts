import type { AddCartItemRequest, CartResponse, UpdateCartItemRequest } from "../types/cart";
import { ApiError, request } from "./client";

const cartItemPath = (itemId: string) => `/cart/items/${encodeURIComponent(itemId)}`;

export async function getCart(signal?: AbortSignal): Promise<CartResponse | null> {
  try {
    return await request<CartResponse>("/cart", { isAuthenticated: true, signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && error.detail === "No active cart") {
      return null;
    }
    throw error;
  }
}

export const addCartItem = (restaurantId: string, item: AddCartItemRequest, signal?: AbortSignal): Promise<CartResponse> =>
  request(`/cart/items?restaurant_id=${encodeURIComponent(restaurantId)}`, {
    isAuthenticated: true, method: "POST", body: JSON.stringify(item), signal,
  });

export const updateCartItem = (itemId: string, changes: UpdateCartItemRequest, signal?: AbortSignal): Promise<CartResponse> =>
  request(cartItemPath(itemId), {
    isAuthenticated: true, method: "PATCH", body: JSON.stringify(changes), signal,
  });

export const removeCartItem = (itemId: string, signal?: AbortSignal): Promise<CartResponse> =>
  request(cartItemPath(itemId), { isAuthenticated: true, method: "DELETE", signal });

export const clearCart = (signal?: AbortSignal): Promise<CartResponse> =>
  request("/cart", { isAuthenticated: true, method: "DELETE", signal });
