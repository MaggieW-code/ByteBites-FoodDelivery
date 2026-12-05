import { useState } from "react";
import { errorMessage } from "../../api/client";
import {
  assignDriver, cancelOrder, completeDelivery, createDelivery, startDelivery, updateOrderStatus,
} from "../../api/staffFulfillment";
import { Badge, type BadgeTone } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { useStaffFulfillment } from "../../hooks/useStaffFulfillment";
import { statusLabel } from "../../lib/orderStatus";
import * as styles from "../../styles/Dashboard.module.css";
import type { OrderStatus } from "../../types/report";
import type { StaffDelivery, StaffOrder } from "../../types/staffFulfillment";

const orderStatuses: OrderStatus[] = ["placed", "preparing", "ready", "out_for_delivery", "delivered", "cancelled"];

function FulfillmentStatus({ status }: { status: OrderStatus | StaffDelivery["status"] }) {
  const tone: BadgeTone = status === "delivered" ? "success"
    : status === "cancelled" || status === "awaiting_driver" ? "neutral"
    : "primary";
  return <Badge tone={tone}>{statusLabel(status)}</Badge>;
}

type Action = [label: string, run: (id: string) => Promise<unknown>];

// The next step the backend allows from each status (ALLOWED_ORDER_TRANSITIONS)
const ORDER_ACTIONS: Partial<Record<OrderStatus, Action[]>> = {
  placed: [["Start preparing", (id) => updateOrderStatus(id, "preparing")], ["Cancel", cancelOrder]],
  preparing: [["Mark ready", (id) => updateOrderStatus(id, "ready")], ["Cancel", cancelOrder]],
  ready: [["Create delivery", createDelivery]],
};
const DELIVERY_ACTIONS: Partial<Record<StaffDelivery["status"], Action[]>> = {
  driver_assigned: [["Start delivery", startDelivery]],
  out_for_delivery: [["Mark delivered", completeDelivery]],
};

export function StaffFulfillmentPanel() {
  const [status, setStatus] = useState<OrderStatus | "">("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [driverIds, setDriverIds] = useState<Record<string, string>>({});
  const [isBusy, setIsBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const state = useStaffFulfillment(status, refreshKey);
  const ordersWithDelivery = new Set(state.status === "loaded" ? state.deliveries.map((delivery) => delivery.order_id) : []);

  async function run(action: () => Promise<unknown>) {
    setIsBusy(true);
    setActionMessage("");
    try {
      await action();
      setRefreshKey((current) => current + 1);
    } catch (failure) {
      setActionMessage(errorMessage(failure, "That change didn't go through. Refresh and try again."));
    } finally {
      setIsBusy(false);
    }
  }

  const buttons = (id: string, actions: Action[] = []) => actions.map(([label, action]) => (
    <Button key={label} variant={label === "Cancel" ? "danger" : "primary"} disabled={isBusy}
      onClick={() => void run(() => action(id))}>{label}</Button>
  ));

  const orderActions = (order: StaffOrder) =>
    order.status === "ready" && ordersWithDelivery.has(order.order_id) ? null : buttons(order.order_id, ORDER_ACTIONS[order.status]);

  function deliveryActions(delivery: StaffDelivery) {
    const id = delivery.delivery_id;
    if (delivery.status !== "awaiting_driver") return buttons(id, DELIVERY_ACTIONS[delivery.status]);
    const driverId = driverIds[id] ?? "";
    return (
      <form className={styles.inlineForm} onSubmit={(event) => {
        event.preventDefault();
        void run(() => assignDriver(id, driverId.trim()));
      }}>
        <label htmlFor={`driver-${id}`} className={styles.visuallyHidden}>Driver ID for {id}</label>
        <input id={`driver-${id}`} value={driverId} placeholder="Driver ID"
          onChange={(event) => setDriverIds((current) => ({ ...current, [id]: event.target.value }))} />
        <Button type="submit" disabled={isBusy || !driverId.trim()}>Assign driver</Button>
      </form>
    );
  }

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
              {orderStatuses.map((value) => <option key={value} value={value}>{statusLabel(value)}</option>)}
            </select>
          </div>
          <Button variant="secondary" onClick={() => setRefreshKey((current) => current + 1)}>Refresh</Button>
        </div>
        {actionMessage && <p role="alert" className={styles.alert}>{actionMessage}</p>}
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
                  <th scope="col" role="columnheader">Actions</th>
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
                    <td role="cell" className={styles.actions}>{orderActions(order)}</td>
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
                  <th scope="col" role="columnheader">Actions</th>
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
                    <td role="cell" className={styles.actions}>{deliveryActions(delivery)}</td>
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
