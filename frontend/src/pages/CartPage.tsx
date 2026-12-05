import { type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { useCart } from "../hooks/useCart";
import { useMenu } from "../hooks/useMenu";
import { useRestaurant } from "../hooks/useRestaurant";
import { formatPrice } from "../lib/formatPrice";
import type { CartResponse } from "../types/cart";
import * as styles from "./CartPage.module.css";

function CartItems({ cart, restaurantId }: { cart: CartResponse; restaurantId: string }) {
  const { menu, error: menuError, retry } = useMenu(restaurantId);
  const { restaurant, error: restaurantError, retry: retryRestaurant } = useRestaurant(restaurantId);
  const { isPending, updateItem, removeItem, clearCart } = useCart();
  const navigate = useNavigate();
  const menuItemsById = new Map(menu?.items.map((item) => [item.id, item]));
  const unavailableItemIds = new Set(cart.unavailable_item_ids);
  if (menu) {
    for (const item of cart.items) {
      if (!menuItemsById.get(item.menu_item_id)?.is_available) unavailableItemIds.add(item.menu_item_id);
    }
  }
  const hasUnavailableItems = unavailableItemIds.size > 0;

  const updateQuantity = (event: FormEvent<HTMLFormElement>, itemId: string, currentQuantity: number) => {
    event.preventDefault();
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    if (Number.isSafeInteger(quantity) && quantity > 0 && quantity !== currentQuantity) {
      void updateItem(itemId, { quantity });
    }
  };

  const displayMoney = (value: string | number) => menu ? formatPrice(value, menu.currency) : value;

  return (
    <Card className={styles.panel}>
      <h2>{restaurant?.name ?? "Restaurant"}</h2>
      {(!menu && !menuError || !restaurant && !restaurantError) && <p role="status">Loading cart details…</p>}
      {restaurantError && (
        <div>
          <p role="alert">{restaurantError}</p>
          <Button variant="secondary" onClick={retryRestaurant}>Retry restaurant</Button>
        </div>
      )}
      {menuError && (
        <div>
          <p role="alert">{menuError}</p>
          <Button variant="secondary" onClick={retry}>Retry menu</Button>
        </div>
      )}
      {hasUnavailableItems && <p role="status">Remove unavailable items before checkout.</p>}
      <ul className={styles.items}>
        {cart.items.map((item) => {
          const details = menuItemsById.get(item.menu_item_id);
          const itemName = details?.name ?? `Item ${item.menu_item_id}`;
          const isUnavailable = unavailableItemIds.has(item.menu_item_id);
          return (
            <li key={item.menu_item_id} className={styles.item}>
              <div>
                <h3>{itemName}</h3>
                {isUnavailable && <p>Unavailable</p>}
                {details && !isUnavailable && (
                  <p>{displayMoney(details.price)} each · Subtotal {displayMoney(Number(details.price) * item.quantity)}</p>
                )}
              </div>
              <form
                key={item.quantity}
                className={styles.actions}
                onSubmit={(event) => updateQuantity(event, item.menu_item_id, item.quantity)}
              >
                <label>
                  Quantity
                  <input
                    aria-label={`Quantity for ${itemName}`}
                    className={styles.quantity}
                    type="number"
                    name="quantity"
                    min={1}
                    step={1}
                    defaultValue={item.quantity}
                    required
                    disabled={isPending || isUnavailable}
                  />
                </label>
                <Button type="submit" variant="secondary" disabled={isPending || isUnavailable}>Update</Button>
                <Button
                  variant="linkDanger"
                  aria-label={`Remove ${itemName}`}
                  disabled={isPending}
                  onClick={() => void removeItem(item.menu_item_id)}
                >
                  Remove
                </Button>
              </form>
            </li>
          );
        })}
      </ul>
      <dl className={styles.totals}>
        <dt>Cart subtotal</dt><dd>{displayMoney(cart.subtotal)}</dd>
        <dt>Total</dt><dd>{displayMoney(cart.total)}</dd>
      </dl>
      <div className={styles.actions}>
        <Button variant="danger" disabled={isPending} onClick={() => void clearCart()}>Clear cart</Button>
        <Button disabled={isPending || hasUnavailableItems || !menu} onClick={() => navigate("/checkout")}>
          Proceed to Checkout
        </Button>
      </div>
    </Card>
  );
}

export function CartPage() {
  const { cart, hasLoadedCart, isPending, error, refreshCart } = useCart();

  return (
    <main>
      <h1>Your cart</h1>
      {isPending && <p role="status">{cart ? "Updating cart…" : "Loading cart…"}</p>}
      {error && (
        <div>
          <p role="alert">{error}</p>
          <Button variant="secondary" onClick={() => void refreshCart()}>Reload cart</Button>
        </div>
      )}
      {cart?.restaurant_id && cart.items.length > 0 && (
        <CartItems key={cart.restaurant_id} cart={cart} restaurantId={cart.restaurant_id} />
      )}
      {hasLoadedCart && !cart?.items.length && (
        <Card className={styles.panel}>
          <p>Your cart is empty.</p>
          <Button disabled>Proceed to Checkout</Button>
        </Card>
      )}
      <Link className={styles.continueShopping} to="/restaurants">Continue Shopping</Link>
    </main>
  );
}
