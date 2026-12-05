import type { OrderStatus } from "../types/report";
import type { StaffDelivery, StaffOrder } from "../types/staffFulfillment";
import { request } from "./client";

const orderPath = (orderId: string) => `/orders/${encodeURIComponent(orderId)}`;
const deliveryPath = (deliveryId: string) => `/deliveries/${encodeURIComponent(deliveryId)}`;

export function fetchStaffOrders(status: OrderStatus | "", signal?: AbortSignal): Promise<StaffOrder[]> {
  const query = status ? "?status=" + encodeURIComponent(status) : "";
  return request<StaffOrder[]>("/orders" + query, { isAuthenticated: true, signal });
}

export function fetchStaffDeliveries(signal?: AbortSignal): Promise<StaffDelivery[]> {
  return request<StaffDelivery[]>("/deliveries", { isAuthenticated: true, signal });
}

export const updateOrderStatus = (orderId: string, status: "preparing" | "ready"): Promise<StaffOrder> =>
  request(`${orderPath(orderId)}/status`, { isAuthenticated: true, method: "PATCH", body: JSON.stringify({ status }) });

export const cancelOrder = (orderId: string): Promise<StaffOrder> =>
  request(`${orderPath(orderId)}/cancel`, { isAuthenticated: true, method: "POST" });

export const createDelivery = (orderId: string): Promise<StaffDelivery> =>
  request("/deliveries", { isAuthenticated: true, method: "POST", body: JSON.stringify({ order_id: orderId }) });

export const assignDriver = (deliveryId: string, driverId: string): Promise<StaffDelivery> =>
  request(`${deliveryPath(deliveryId)}/driver`, {
    isAuthenticated: true, method: "PATCH", body: JSON.stringify({ driver_id: driverId }),
  });

export const startDelivery = (deliveryId: string): Promise<StaffDelivery> =>
  request(`${deliveryPath(deliveryId)}/start`, { isAuthenticated: true, method: "POST" });

export const completeDelivery = (deliveryId: string): Promise<StaffDelivery> =>
  request(`${deliveryPath(deliveryId)}/complete`, { isAuthenticated: true, method: "POST" });
