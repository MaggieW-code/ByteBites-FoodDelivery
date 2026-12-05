import { useState, type FormEvent } from "react";
import { Badge } from "../../../components/Badge";
import { Button } from "../../../components/Button";
import { formatPrice } from "../../../lib/formatPrice";
import { useCart } from "../../../hooks/useCart";
import { useMenu } from "../../../hooks/useMenu";
import type { MenuItem } from "../../../types/menu";
import * as styles from "../RestaurantPage.module.css";

type MenuSectionProps = {
  restaurantId: string;
  isCustomer: boolean;
  isRestaurantActive: boolean;
};

/** The menu as a list of item cards, with loading, error (try again) and empty states. */
export function MenuSection({ restaurantId, isCustomer, isRestaurantActive }: MenuSectionProps) {
  const { menu, error, retry } = useMenu(restaurantId);
  const { cart, isPending, error: cartError, addItem, replaceCart, refreshCart } = useCart();
  const [success, setSuccess] = useState("");

  const handleAdd = async (event: FormEvent<HTMLFormElement>, item: MenuItem) => {
    event.preventDefault();
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    if (!cart || isPending || !item.is_available || !isRestaurantActive || !Number.isSafeInteger(quantity) || quantity < 1) return;
    const hasRestaurantConflict = cart.restaurant_id !== null && cart.restaurant_id !== restaurantId;
    if (hasRestaurantConflict && !window.confirm("Clear the items from your current restaurant and add this item?")) return;

    setSuccess("");
    const add = hasRestaurantConflict ? replaceCart : addItem;
    if (await add(restaurantId, { menu_item_id: item.id, quantity })) {
      setSuccess(`Added ${quantity} × ${item.name} to your cart.`);
    }
  };

  return (
    <section aria-labelledby="menu-heading" className={styles.menu}>
      <div className={styles.menuHeader}>
        <h2 id="menu-heading" className={styles.menuTitle}>Menu</h2>
        {menu && <p className={styles.muted}>Prices in {menu.currency}</p>}
      </div>

      {!menu && !error && <p role="status" className={styles.muted}>Loading menu…</p>}
      {error && (
        <div role="alert" className={styles.alert}>
          <p>{error}</p>
          <Button variant="secondary" onClick={retry}>Try again</Button>
        </div>
      )}
      {menu && menu.items.length === 0 && <p className={styles.empty}>This restaurant hasn't added a menu yet.</p>}
      {isCustomer && success && <p role="status" className={styles.muted}>{success}</p>}
      {isCustomer && cartError && (
        <div className={styles.alert}>
          <p role="alert">{cartError}</p>
          <Button variant="secondary" disabled={isPending} onClick={() => void refreshCart()}>Reload cart</Button>
        </div>
      )}

      {menu && menu.items.length > 0 && (
        <ul className={styles.items}>
          {menu.items.map((item) => (
            <li key={item.id} className={item.is_available ? styles.item : `${styles.item} ${styles.unavailable}`}>
              <div className={styles.itemText}>
                <h3 className={styles.itemName}>{item.name}</h3>
                <p className={styles.itemDescription}>{item.description}</p>
                {!item.is_available && <Badge>Sold out</Badge>}
              </div>
              <div className={styles.itemText}>
                <p className={styles.price}>{formatPrice(item.price, menu.currency)}</p>
                {isCustomer && (
                  <form className={styles.orderControls} onSubmit={(event) => void handleAdd(event, item)}>
                    <label>
                      Quantity
                      <input
                        aria-label={`Quantity for ${item.name}`}
                        className={styles.quantity}
                        name="quantity"
                        type="number"
                        min={1}
                        step={1}
                        defaultValue={1}
                        required
                        disabled={!item.is_available || !isRestaurantActive || !cart || isPending}
                      />
                    </label>
                    <Button type="submit" disabled={!item.is_available || !isRestaurantActive || !cart || isPending}>
                      Add to Cart
                    </Button>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
