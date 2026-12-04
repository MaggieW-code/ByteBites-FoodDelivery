import type { OrderStatus } from "../types/report";
import type { StaffDelivery, StaffOrder } from "../types/staffFulfillment";
import { request } from "./client";

export function fetchStaffOrders(status: OrderStatus | "", signal?: AbortSignal): Promise<StaffOrder[]> {
  const query = status ? "?status=" + encodeURIComponent(status) : "";
  return request<StaffOrder[]>("/orders" + query, { isAuthenticated: true, signal });
}

export function fetchStaffDeliveries(signal?: AbortSignal): Promise<StaffDelivery[]> {
  return request<StaffDelivery[]>("/deliveries", { isAuthenticated: true, signal });
}
