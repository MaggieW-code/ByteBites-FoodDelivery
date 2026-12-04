import { useEffect, useState } from "react";
import { fetchRestaurantById } from "../../api/restaurants";
import type { Restaurant } from "../../types/restaurant";

type RestaurantState = { restaurant: Restaurant | null; isLoading: boolean; error: string };

/** One restaurant by id; starts over whenever the id changes. */
export function useRestaurant(restaurantId: string): RestaurantState {
  const [state, setState] = useState<RestaurantState>({ restaurant: null, isLoading: true, error: "" });

  useEffect(() => {
    let isCurrent = true;
    setState({ restaurant: null, isLoading: true, error: "" });
    fetchRestaurantById(restaurantId)
      .then((restaurant) => {
        if (isCurrent) setState({ restaurant, isLoading: false, error: "" });
      })
      .catch((failure: Error) => {
        if (isCurrent) setState({ restaurant: null, isLoading: false, error: failure.message });
      });
    return () => {
      isCurrent = false;
    };
  }, [restaurantId]);

  return state;
}
