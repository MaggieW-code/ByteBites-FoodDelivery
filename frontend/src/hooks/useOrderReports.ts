import { useEffect, useState } from "react";
import { ApiError } from "../api/client";
import { fetchReports } from "../api/reports";
import type { OrderReports } from "../types/report";

type ReportsState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; reports: OrderReports };

export function useOrderReports(): ReportsState {
  const [state, setState] = useState<ReportsState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetchReports(controller.signal)
      .then((reports) => {
        if (!controller.signal.aborted) setState({ status: "ready", reports });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const message = error instanceof ApiError && error.status === 403
          ? "Your account does not have access to reports."
          : "Unable to load reports. Refresh this page to try again.";
        setState({ status: "error", message });
      });
    return () => controller.abort();
  }, []);

  return state;
}
