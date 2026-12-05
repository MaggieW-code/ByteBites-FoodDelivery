import type { Restaurant } from "../types/restaurant";
import * as styles from "../styles/Dashboard.module.css";

export function RestaurantSaveSummary({ restaurant, message }: { restaurant: Restaurant; message: string }) {
  return (
    <div role="status">
      <p className={styles.feedback}>{message}</p>
      <dl className={styles.details}>
        <dt>Name</dt><dd>{restaurant.name}</dd>
        <dt>Restaurant ID</dt><dd>{restaurant.id}</dd>
        <dt>Cuisine</dt><dd>{restaurant.cuisine}</dd>
        <dt>Address</dt><dd>{restaurant.address}</dd>
      </dl>
    </div>
  );
}
