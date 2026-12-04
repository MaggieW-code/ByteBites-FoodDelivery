import { useState } from "react";
import { useDebounce } from "../../hooks/useDebounce";
import { searchRestaurants } from "../../lib/searchRestaurants";
import { CuisineFilter } from "./components/CuisineFilter";
import { RestaurantCard } from "./components/RestaurantCard";
import { useRestaurants } from "./useRestaurants";
import * as styles from "./DiscoverPage.module.css";

export function DiscoverPage() {
  const [cuisine, setCuisine] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebounce(searchTerm, 250);
  const { restaurants, cuisineOptions, isLoading, error } = useRestaurants(cuisine);

  const visibleRestaurants = searchRestaurants(restaurants, debouncedSearch);
  const isReady = !isLoading && !error;
  const countLabel = `${restaurants.length} ${restaurants.length === 1 ? "restaurant" : "restaurants"}`;

  return (
    <main>
      <header className={styles.intro}>
        <h1 className={styles.title}>What are you craving?</h1>
        {isReady && <p className={styles.subtitle}>{countLabel} to choose from</p>}
      </header>

      <div className={styles.controls}>
        <div className={styles.search}>
          <label htmlFor="restaurant-search">Search restaurants</label>
          <div className={styles.searchBox}>
            <svg aria-hidden="true" className={styles.searchIcon} width="20" height="20" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              id="restaurant-search"
              type="search"
              placeholder="Burgers, sushi, tacos…"
              className={styles.searchInput}
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>
        </div>
        <CuisineFilter options={cuisineOptions} selected={cuisine} onSelect={setCuisine} />
      </div>

      {isLoading && <p role="status" className={styles.message}>Loading restaurants…</p>}
      {error && <p role="alert" className={styles.alert}>{error}</p>}

      {isReady && restaurants.length === 0 && (
        <p className={styles.message}>
          {cuisine ? "No restaurants match this cuisine." : "No restaurants available."}
        </p>
      )}
      {isReady && restaurants.length > 0 && visibleRestaurants.length === 0 && (
        <p className={styles.message}>No restaurants match "{debouncedSearch}".</p>
      )}

      {isReady && visibleRestaurants.length > 0 && (
        <ul className={styles.grid}>
          {visibleRestaurants.map((restaurant) => (
            <RestaurantCard key={restaurant.id} restaurant={restaurant} />
          ))}
        </ul>
      )}
    </main>
  );
}
