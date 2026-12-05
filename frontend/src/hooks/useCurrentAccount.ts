import { useEffect, useState, useSyncExternalStore } from "react";
import { getCurrentAccount } from "../api/accounts";
import { ApiError, clearAccessToken, getAccessToken, subscribeToAccessToken } from "../api/client";
import type { Account } from "../types/account";

export type CurrentAccountState =
  | { status: "loading" }
  | { status: "signed-in"; account: Account }
  | { status: "signed-out" }
  | { status: "error" };

export function useAccessToken() {
  return useSyncExternalStore(subscribeToAccessToken, getAccessToken);
}

// Asks the backend who the saved token belongs to, again whenever the token changes (sign in, sign out).
// A rejected token is forgotten.
export function useCurrentAccount(): CurrentAccountState {
  const token = useAccessToken();
  const [snapshot, setSnapshot] = useState<{ token: string; state: CurrentAccountState }>();

  useEffect(() => {
    if (!token) {
      setSnapshot(undefined);
      return;
    }
    const controller = new AbortController();
    const isCurrent = () => !controller.signal.aborted && getAccessToken() === token;
    getCurrentAccount(controller.signal)
      .then((account) => {
        if (isCurrent()) setSnapshot({ token, state: { status: "signed-in", account } });
      })
      .catch((error) => {
        if (!isCurrent()) return;
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          clearAccessToken();
        } else {
          setSnapshot({ token, state: { status: "error" } });
        }
      });
    return () => controller.abort();
  }, [token]);

  if (!token) return { status: "signed-out" };
  return snapshot?.token === token ? snapshot.state : { status: "loading" };
}
