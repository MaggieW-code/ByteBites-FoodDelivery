import type { CheckoutRequest, CustomerOrder } from "../types/customerOrder";
import { request } from "./client";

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

export function cancelCustomerOrder(orderId: string): Promise<CustomerOrder> {
  return request<CustomerOrder>(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST", isAuthenticated: true });
}
