import { useState } from "react";
import { useStaffFulfillment } from "../../hooks/useStaffFulfillment";
import type { OrderStatus } from "../../types/report";

const orderStatuses: OrderStatus[] = ["placed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"];
const statusLabel = (status: string) => status.replaceAll("_", " ");

export function StaffFulfillmentPanel() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [refreshKey, setRefreshKey] = useState(0);
  const state = useStaffFulfillment(status, refreshKey);

  return (
    <section aria-labelledby="fulfillment-heading">
      <h2 id="fulfillment-heading">Orders and deliveries</h2>
      <label htmlFor="staff-order-status">Order status</label>
      <select id="staff-order-status" value={status} onChange={(event) => setStatus(event.target.value as OrderStatus | "")}>
        <option value="">All statuses</option>
        {orderStatuses.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
      </select>
      <button type="button" onClick={() => setRefreshKey((current) => current + 1)}>Refresh</button>
      {state.status === "loading" && <p role="status">Loading orders and deliveries?</p>}
      {state.status === "error" && <p role="alert">Unable to load orders and deliveries.</p>}
      {state.status === "loaded" && (
        <>
          <h3>Orders</h3>
          {state.orders.length ? (
            <table>
              <thead><tr><th scope="col">Order</th><th scope="col">Restaurant</th><th scope="col">Status</th></tr></thead>
              <tbody>{state.orders.map((order) => (
                <tr key={order.order_id}><td>{order.order_id}</td><td>{order.restaurant_id}</td><td>{statusLabel(order.status)}</td></tr>
              ))}</tbody>
            </table>
          ) : <p>No orders match this status.</p>}
          <h3>Deliveries</h3>
          {state.deliveries.length ? (
            <table>
              <thead><tr><th scope="col">Delivery</th><th scope="col">Order</th><th scope="col">Driver</th><th scope="col">Status</th></tr></thead>
              <tbody>{state.deliveries.map((delivery) => (
                <tr key={delivery.delivery_id}>
                  <td>{delivery.delivery_id}</td><td>{delivery.order_id}</td>
                  <td>{delivery.driver_id ?? "Unassigned"}</td><td>{statusLabel(delivery.status)}</td>
                </tr>
              ))}</tbody>
            </table>
          ) : <p>No deliveries yet.</p>}
        </>
      )}
    </section>
  );
}
