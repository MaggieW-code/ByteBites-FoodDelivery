export type OrderStatus = "placed" | "preparing" | "ready" | "out_for_delivery" | "delivered" | "cancelled";

export type RestaurantRevenue = {
  restaurant_id: string;
  revenue: string;
};

export type OrderedItem = {
  restaurant_id: string;
  item_id: string;
  name: string;
  quantity: number;
};

export type OrderReports = {
  revenue_by_restaurant: RestaurantRevenue[];
  most_ordered_items: OrderedItem[];
  order_counts_by_status: Record<OrderStatus, number>;
};
