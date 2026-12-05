import { Badge } from "../../../components/Badge";
import { getTileTone } from "../../../lib/getTileTone";
import type { Restaurant } from "../../../types/restaurant";
import * as styles from "../RestaurantPage.module.css";

type RestaurantHeroProps = {
  restaurant: Restaurant;
};

/** Cuisine-coloured banner with the name, then rating, address and open status. No photos exist yet. */
export function RestaurantHero({ restaurant }: RestaurantHeroProps) {
  const { name, cuisine, rating, address, is_active } = restaurant;
  return (
    <header>
      <div className={`${styles.banner} ${styles[`tone${getTileTone(cuisine)}`]}`}>
        <span aria-hidden="true" className={styles.bannerInitial}>{name.trim().charAt(0).toUpperCase()}</span>
        <p className={styles.cuisine}>{cuisine}</p>
        <h1 className={styles.name}>{name}</h1>
      </div>

      <div className={styles.meta}>
        <span className={styles.metaItem}>
          <svg aria-hidden="true" className={styles.star} width="16" height="16" viewBox="0 0 24 24">
            <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
          </svg>
          <strong>{rating}</strong>
          <span className={styles.muted}>out of 5</span>
        </span>
        <span className={`${styles.metaItem} ${styles.muted}`}>
          <svg aria-hidden="true" className={styles.icon} width="16" height="16" viewBox="0 0 24 24">
            <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
          {address}
        </span>
        {is_active ? <Badge tone="success">Open</Badge> : <Badge>Closed</Badge>}
      </div>
    </header>
  );
}
