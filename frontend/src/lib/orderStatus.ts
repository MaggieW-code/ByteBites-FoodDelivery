import type { BadgeTone } from "../components/Badge";
import type { OrderStatus } from "../types/report";

/** The order's path from checkout to the door, in the backend's order (`ALLOWED_ORDER_TRANSITIONS`). */
export const ORDER_PROGRESS: OrderStatus[] = ["placed", "preparing", "ready", "out_for_delivery", "delivered"];

/** "out_for_delivery" → "Out for delivery"; works for order and delivery statuses. */
export const statusLabel = (status: string): string => {
  const label = status.replaceAll("_", " ");
  return label[0].toUpperCase() + label.slice(1);
};

export const isActiveOrder = (status: OrderStatus): boolean => status !== "delivered" && status !== "cancelled";

/** Customers may cancel only while the kitchen hasn't started. */
export const canCustomerCancel = (status: OrderStatus): boolean => status === "placed";

export const orderStatusTone = (status: OrderStatus): BadgeTone =>
  status === "delivered" ? "success" : status === "cancelled" ? "neutral" : "primary";
