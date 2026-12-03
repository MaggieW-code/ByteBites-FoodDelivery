import { useEffect, useState } from "react";
import { fetchMenu } from "../../api/menus";
import type { Menu } from "../../types/menu";

type MenuState = { menu: Menu | null; error: string; retry: () => void };

/** A restaurant's menu; `retry` loads it again after an error. */
export function useMenu(restaurantId: string): MenuState {
  const [menu, setMenu] = useState<Menu | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setMenu(null);
    setError("");
    fetchMenu(restaurantId, controller.signal)
      .then((loaded) => {
        if (!controller.signal.aborted) setMenu(loaded);
      })
      .catch((failure: Error) => {
        if (!controller.signal.aborted) setError(failure.message);
      });
    return () => controller.abort();
  }, [restaurantId, attempt]);

  return { menu, error, retry: () => setAttempt((count) => count + 1) };
}
