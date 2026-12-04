import { useEffect, useState } from "react";
import { fetchStaffDeliveries, fetchStaffOrders } from "../api/staffFulfillment";
import type { OrderStatus } from "../types/report";
import type { StaffDelivery, StaffOrder } from "../types/staffFulfillment";

type FulfillmentState =
  | { status: "loading" | "error" }
  | { status: "loaded"; orders: StaffOrder[]; deliveries: StaffDelivery[] };

export function useStaffFulfillment(orderStatus: OrderStatus | "", refreshKey: number): FulfillmentState {
  const [state, setState] = useState<FulfillmentState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    Promise.all([fetchStaffOrders(orderStatus, controller.signal), fetchStaffDeliveries(controller.signal)])
      .then(([orders, deliveries]) => {
        if (!controller.signal.aborted) setState({ status: "loaded", orders, deliveries });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return () => controller.abort();
  }, [orderStatus, refreshKey]);

  return state;
}
