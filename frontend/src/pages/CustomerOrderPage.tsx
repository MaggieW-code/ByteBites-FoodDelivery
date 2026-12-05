import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { fetchCustomerOrder } from "../api/customerOrders";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import type { CustomerOrder } from "../types/customerOrder";
import { formatPrice } from "./RestaurantPage/formatPrice";
import * as styles from "../styles/CustomerOrder.module.css";

type OrderState =
  | { status: "loading" | "error" | "missing" }
  | { status: "ready"; orderId: string; order: CustomerOrder };

export function CustomerOrderPage({ isConfirmation = false }: { isConfirmation?: boolean }) {
  const { orderId = "" } = useParams();
  const [state, setState] = useState<OrderState>({ status: "loading" });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchCustomerOrder(orderId, controller.signal)
      .then((order) => {
        if (!controller.signal.aborted) setState({ status: "ready", orderId, order });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ status: error instanceof ApiError && error.status === 404 ? "missing" : "error" });
        }
      });
    return () => controller.abort();
  }, [orderId, revision]);

  const order = state.status === "ready" && state.orderId === orderId ? state.order : null;
  return (
    <main className={styles.page}>
      <h1>{isConfirmation ? order ? "Order placed" : "Order confirmation" : "Order details"}</h1>
      {state.status === "loading" && <p role="status">Loading your order...</p>}
      {state.status === "missing" && <p role="alert">Order not found.</p>}
      {state.status === "error" && <Card className={styles.card}>
        <p role="alert">Unable to load your order.</p>
        <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Try again</Button>
      </Card>}
      {order && (
        <Card as="section" className={styles.card} aria-labelledby="order-summary-heading">
          <h2 id="order-summary-heading">{order.restaurant_snapshot?.name ?? order.restaurant_id}</h2>
          <dl className={styles.details}>
            <dt>Order ID</dt><dd>{order.order_id}</dd>
            <dt>Order status</dt>
            <dd><Badge tone={order.status === "delivered" ? "success" : "neutral"}>{order.status.replace(/_/g, " ")}</Badge></dd>
            <dt>Payment</dt><dd>Payment status unavailable</dd>
            <dt>Delivery address</dt><dd>{order.delivery_address?.address ?? "No address recorded"}</dd>
          </dl>
          <ul className={styles.items}>
            {order.items.map((item) =>
              <li key={item.item_id}>{item.name} × {item.quantity} · {order.currency ? formatPrice(item.line_total, order.currency) : item.line_total}</li>,
            )}
          </ul>
          <p><strong>Final total {order.currency ? formatPrice(order.total, order.currency) : order.total}</strong></p>
        </Card>
      )}
      <nav className={styles.links} aria-label="Order navigation">
        <Link to="/restaurants">Continue shopping</Link>
        {isConfirmation && order && <Link to={`/orders/${encodeURIComponent(order.order_id)}`}>View order</Link>}
        <Link to="/orders">Order history</Link>
      </nav>
    </main>
  );
}
