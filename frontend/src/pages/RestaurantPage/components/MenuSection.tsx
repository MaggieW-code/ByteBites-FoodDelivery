import { Badge } from "../../../components/Badge";
import { Button } from "../../../components/Button";
import { formatPrice } from "../formatPrice";
import { useMenu } from "../useMenu";
import * as styles from "../RestaurantPage.module.css";

type MenuSectionProps = {
  restaurantId: string;
};

/** The menu as a list of item cards, with loading, error (try again) and empty states. */
export function MenuSection({ restaurantId }: MenuSectionProps) {
  const { menu, error, retry } = useMenu(restaurantId);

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

      {menu && menu.items.length > 0 && (
        <ul className={styles.items}>
          {menu.items.map((item) => (
            <li key={item.id} className={item.is_available ? styles.item : `${styles.item} ${styles.unavailable}`}>
              <div className={styles.itemText}>
                <h3 className={styles.itemName}>{item.name}</h3>
                <p className={styles.itemDescription}>{item.description}</p>
                {!item.is_available && <Badge>Sold out</Badge>}
              </div>
              <p className={styles.price}>{formatPrice(item.price, menu.currency)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
