import { useEffect, useState } from "react";
import { fetchRestaurants } from "../../api/restaurants";
import type { Restaurant } from "../../types/restaurant";
import { getCuisineOptions } from "./getCuisineOptions";

type RestaurantsState = {
  restaurants: Restaurant[];
  cuisineOptions: string[];
  isLoading: boolean;
  error: string;
};

/** Restaurants for a cuisine ("" = all). Cuisine options come from the unfiltered list. */
export function useRestaurants(cuisine: string): RestaurantsState {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [cuisineOptions, setCuisineOptions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setError("");
    fetchRestaurants(cuisine)
      .then((loaded) => {
        if (!isCurrent) return;
        setRestaurants(loaded);
        if (!cuisine) setCuisineOptions(getCuisineOptions(loaded));
      })
      .catch(() => {
        if (isCurrent) setError("Unable to load restaurants. Please reload to try again.");
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [cuisine]);

  return { restaurants, cuisineOptions, isLoading, error };
}
