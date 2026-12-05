import type { CheckoutCart, CheckoutRequest, CustomerOrder } from "../types/customerOrder";
import { ApiError, request } from "./client";

export async function fetchCheckoutCart(signal: AbortSignal): Promise<CheckoutCart | null> {
  try {
    return await request<CheckoutCart>("/cart", { isAuthenticated: true, signal });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && error.detail === "No active cart") return null;
    throw error;
  }
}

export function placeOrder(checkout: CheckoutRequest): Promise<CustomerOrder> {
  return request<CustomerOrder>("/checkout", {
    method: "POST",
    isAuthenticated: true,
    body: JSON.stringify(checkout),
  });
}

export function fetchCustomerOrder(orderId: string, signal: AbortSignal): Promise<CustomerOrder> {
  return request<CustomerOrder>(`/orders/${encodeURIComponent(orderId)}`, { isAuthenticated: true, signal });
}

export function fetchCustomerOrders(customerId: string, signal: AbortSignal): Promise<CustomerOrder[]> {
  return request<CustomerOrder[]>(`/customers/${encodeURIComponent(customerId)}/orders`, {
    isAuthenticated: true,
    signal,
  });
}
