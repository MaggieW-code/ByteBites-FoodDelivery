import type { OrderStatus } from "./report";

export type StaffOrder = {
  order_id: string;
  restaurant_id: string;
  status: OrderStatus;
};

export type StaffDelivery = {
  delivery_id: string;
  order_id: string;
  driver_id: string | null;
  status: "awaiting_driver" | "driver_assigned" | "out_for_delivery" | "delivered";
};
