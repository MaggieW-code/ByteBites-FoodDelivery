import type { OrderReports } from "../types/report";
import { request } from "./client";

export function fetchReports(signal?: AbortSignal): Promise<OrderReports> {
  return request<OrderReports>("/reports", { isAuthenticated: true, signal });
}
