import { useEffect, useState } from "react";
import { fetchCheckoutCart } from "../api/customerOrders";
import { fetchMenu } from "../api/menus";
import { fetchRestaurantById } from "../api/restaurants";
import type { CheckoutCart } from "../types/customerOrder";
import type { Menu } from "../types/menu";
import type { Restaurant } from "../types/restaurant";

type CheckoutPreview =
  | { status: "loading" | "empty" | "error" }
  | { status: "ready"; cart: CheckoutCart; restaurant: Restaurant; menu: Menu };

export function useCheckoutPreview(revision: number): CheckoutPreview {
  const [preview, setPreview] = useState<CheckoutPreview>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setPreview({ status: "loading" });
    async function load() {
      try {
        const cart = await fetchCheckoutCart(controller.signal);
        if (controller.signal.aborted) return;
        if (!cart?.restaurant_id || cart.items.length === 0) {
          setPreview({ status: "empty" });
          return;
        }
        const [restaurant, menu] = await Promise.all([
          fetchRestaurantById(cart.restaurant_id),
          fetchMenu(cart.restaurant_id, controller.signal),
        ]);
        if (!controller.signal.aborted) setPreview({ status: "ready", cart, restaurant, menu });
      } catch {
        if (!controller.signal.aborted) setPreview({ status: "error" });
      }
    }
    void load();
    return () => controller.abort();
  }, [revision]);

  return preview;
}
