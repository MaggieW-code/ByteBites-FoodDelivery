import type { DeliveryAddress } from "./account";
import type { OrderStatus } from "./report";

export interface CustomerOrder {
  order_id: string;
  customer_id: string;
  restaurant_id: string;
  restaurant_snapshot: { name: string; address: string } | null;
  delivery_address: DeliveryAddress | null;
  currency: string | null;
  items: { item_id: string; name: string; quantity: number; unit_price: string; line_total: string }[];
  total: string;
  status: OrderStatus;
  created_at: string;
}

export interface CheckoutCart {
  id: string;
  restaurant_id: string | null;
  items: { menu_item_id: string; quantity: number }[];
  total: string;
  unavailable_item_ids?: string[];
}

export interface CheckoutRequest {
  cart_id: string;
  delivery_address_id: string;
}
