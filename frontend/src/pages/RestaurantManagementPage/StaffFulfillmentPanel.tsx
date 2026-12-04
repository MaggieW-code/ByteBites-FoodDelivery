import { useState } from "react";
import { Badge, type BadgeTone } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { useStaffFulfillment } from "../../hooks/useStaffFulfillment";
import * as styles from "../../styles/Dashboard.module.css";
import type { OrderStatus } from "../../types/report";
import type { StaffDelivery } from "../../types/staffFulfillment";

const orderStatuses: OrderStatus[] = ["placed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"];

function formatStatus(status: OrderStatus | StaffDelivery["status"]): string {
  const label = status.replaceAll("_", " ");
  return label[0].toUpperCase() + label.slice(1);
}

function FulfillmentStatus({ status }: { status: OrderStatus | StaffDelivery["status"] }) {
  const tone: BadgeTone = status === "delivered" ? "success"
    : status === "cancelled" || status === "awaiting_driver" ? "neutral"
    : "primary";
  return <Badge tone={tone}>{formatStatus(status)}</Badge>;
}

export function StaffFulfillmentPanel() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [refreshKey, setRefreshKey] = useState(0);
  const state = useStaffFulfillment(status, refreshKey);

  return (
    <section aria-labelledby="fulfillment-heading" className={styles.page}>
      <h2 id="fulfillment-heading" className={styles.title}>Orders and deliveries</h2>
      <Card as="section" aria-labelledby="orders-heading" className={styles.card}>
        <h3 id="orders-heading" className={styles.sectionTitle}>Order management</h3>
        <div className={styles.filters}>
          <div>
            <label htmlFor="staff-order-status">Order status</label>
            <select id="staff-order-status" value={status}
              onChange={(event) => setStatus(event.target.value as OrderStatus | "")}>
              <option value="">All statuses</option>
              {orderStatuses.map((value) => <option key={value} value={value}>{formatStatus(value)}</option>)}
            </select>
          </div>
          <Button variant="secondary" onClick={() => setRefreshKey((current) => current + 1)}>Refresh</Button>
        </div>
        {state.status === "loading" && <p role="status" className={styles.note}>Loading orders and deliveries...</p>}
        {state.status === "error" && <p role="alert" className={styles.alert}>Unable to load orders and deliveries.</p>}
        {state.status === "loaded" && (state.orders.length ? (
          <div className={styles.tableScroll} role="region" aria-label="Orders table" tabIndex={0}>
            <table className={styles.table}>
              <thead>
                <tr><th scope="col">Order</th><th scope="col">Restaurant</th><th scope="col">Status</th></tr>
              </thead>
              <tbody>
                {state.orders.map((order) => (
                  <tr key={order.order_id}>
                    <th scope="row" className={styles.identifier}>{order.order_id}</th>
                    <td className={styles.identifier}>{order.restaurant_id}</td>
                    <td><FulfillmentStatus status={order.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className={styles.note}>No orders match this status.</p>)}
      </Card>
      <Card as="section" aria-labelledby="deliveries-heading" className={styles.card}>
        <h3 id="deliveries-heading" className={styles.sectionTitle}>Delivery management</h3>
        {state.status === "loaded" && (state.deliveries.length ? (
          <div className={styles.tableScroll} role="region" aria-label="Deliveries table" tabIndex={0}>
            <table className={styles.table}>
              <thead>
                <tr><th scope="col">Delivery</th><th scope="col">Order</th><th scope="col">Driver</th><th scope="col">Status</th></tr>
              </thead>
              <tbody>
                {state.deliveries.map((delivery) => (
                  <tr key={delivery.delivery_id}>
                    <th scope="row" className={styles.identifier}>{delivery.delivery_id}</th>
                    <td className={styles.identifier}>{delivery.order_id}</td>
                    <td className={styles.identifier}>{delivery.driver_id ?? "Unassigned"}</td>
                    <td><FulfillmentStatus status={delivery.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className={styles.note}>No deliveries yet.</p>)}
      </Card>
    </section>
  );
}
