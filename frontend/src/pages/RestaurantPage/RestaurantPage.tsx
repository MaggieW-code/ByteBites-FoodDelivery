import { Link, useOutletContext, useParams } from "react-router-dom";
import type { Account } from "../../types/account";
import { MenuSection } from "./components/MenuSection";
import { RestaurantHero } from "./components/RestaurantHero";
import { useRestaurant } from "../../hooks/useRestaurant";
import * as styles from "./RestaurantPage.module.css";

export function RestaurantPage() {
  const { restaurantId = "" } = useParams();
  const account = useOutletContext<Account | null>();
  const { restaurant, isLoading, error } = useRestaurant(restaurantId);

  return (
    <main>
      <Link to="/restaurants" className={styles.back}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" className={styles.icon}>
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to Discover
      </Link>

      {isLoading && <p role="status" className={styles.muted}>Loading restaurant…</p>}
      {error && <p role="alert" className={styles.alert}>{error}</p>}
      {restaurant && (
        <article className={styles.article}>
          <RestaurantHero restaurant={restaurant} />
          <MenuSection
            key={restaurant.id}
            restaurantId={restaurant.id}
            isCustomer={account?.role === "customer"}
            isRestaurantActive={restaurant.is_active}
          />
        </article>
      )}
    </main>
  );
}
