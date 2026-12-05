export type CartItem = {
  menu_item_id: string;
  quantity: number;
};

export type CartResponse = {
  id: string;
  customer_id: string;
  restaurant_id: string | null;
  items: CartItem[];
  status: "active" | "checked_out";
  subtotal: string;
  total: string;
  // Older backend responses omit this field.
  unavailable_item_ids?: string[];
};

export type AddCartItemRequest = CartItem;
export type UpdateCartItemRequest = Pick<CartItem, "quantity">;
