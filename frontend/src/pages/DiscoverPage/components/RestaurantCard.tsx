import { Link } from "react-router-dom";
import { Badge } from "../../../components/Badge";
import { Card } from "../../../components/Card";
import { getTileTone } from "../../../lib/getTileTone";
import type { Restaurant } from "../../../types/restaurant";
import * as styles from "./RestaurantCard.module.css";

type RestaurantCardProps = {
  restaurant: Restaurant;
};

/** A list item linking to the restaurant: initial tile, name, cuisine, rating, address. */
export function RestaurantCard({ restaurant }: RestaurantCardProps) {
  const { id, name, cuisine, rating, address, is_active } = restaurant;
  return (
    <Card as="li" className={styles.card}>
      <Link to={`/restaurants/${encodeURIComponent(id)}`} className={styles.link}>
        <div className={styles.top}>
          <span aria-hidden="true" className={`${styles.tile} ${styles[`tone${getTileTone(cuisine)}`]}`}>
            {name.trim().charAt(0).toUpperCase()}
          </span>
          <div className={styles.titleBlock}>
            <h2 className={styles.name}>{name}</h2>
            <p className={styles.meta}>
              <span>{cuisine}</span>
              <span aria-hidden="true">·</span>
              <svg aria-hidden="true" className={styles.star} width="15" height="15" viewBox="0 0 24 24">
                <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
              </svg>
              <span className={styles.rating}>
                <span className={styles.visuallyHidden}>Rated </span>
                {rating}
                <span className={styles.visuallyHidden}> out of 5</span>
              </span>
            </p>
          </div>
        </div>
        <p className={styles.address}>
          <svg aria-hidden="true" className={styles.pin} width="16" height="16" viewBox="0 0 24 24">
            <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
            <circle cx="12" cy="9.5" r="2.5" />
          </svg>
          {address}
        </p>
        <span className={styles.footer}>
          {is_active ? <span className={styles.cta}>View menu →</span> : <Badge>Closed</Badge>}
        </span>
      </Link>
    </Card>
  );
}
