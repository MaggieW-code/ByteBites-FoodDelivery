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
            <table role="table" className={`${styles.table} ${styles.stackedTable}`}>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">Order</th>
                  <th scope="col" role="columnheader">Restaurant</th>
                  <th scope="col" role="columnheader">Status</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {state.orders.map((order) => (
                  <tr key={order.order_id} role="row">
                    <th scope="row" role="rowheader" className={styles.identifier}>
                      <span className={styles.mobileLabel} aria-hidden="true">Order</span>{order.order_id}
                    </th>
                    <td role="cell" className={styles.identifier}>
                      <span className={styles.mobileLabel} aria-hidden="true">Restaurant</span>{order.restaurant_id}
                    </td>
                    <td role="cell">
                      <span className={styles.mobileLabel} aria-hidden="true">Status</span>
                      <FulfillmentStatus status={order.status} />
                    </td>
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
            <table role="table" className={`${styles.table} ${styles.stackedTable}`}>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">Delivery</th>
                  <th scope="col" role="columnheader">Order</th>
                  <th scope="col" role="columnheader">Driver</th>
                  <th scope="col" role="columnheader">Status</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {state.deliveries.map((delivery) => (
                  <tr key={delivery.delivery_id} role="row">
                    <th scope="row" role="rowheader" className={styles.identifier}>
                      <span className={styles.mobileLabel} aria-hidden="true">Delivery</span>{delivery.delivery_id}
                    </th>
                    <td role="cell" className={styles.identifier}>
                      <span className={styles.mobileLabel} aria-hidden="true">Order</span>{delivery.order_id}
                    </td>
                    <td role="cell" className={styles.identifier}>
                      <span className={styles.mobileLabel} aria-hidden="true">Driver</span>{delivery.driver_id ?? "Unassigned"}
                    </td>
                    <td role="cell">
                      <span className={styles.mobileLabel} aria-hidden="true">Status</span>
                      <FulfillmentStatus status={delivery.status} />
                    </td>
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
