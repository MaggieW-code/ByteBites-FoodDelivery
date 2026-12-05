import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { errorMessage } from "../api/client";
import { cancelCustomerOrder, fetchCustomerOrders } from "../api/customerOrders";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { formatPrice } from "../lib/formatPrice";
import { canCustomerCancel, isActiveOrder, orderStatusTone, statusLabel } from "../lib/orderStatus";
import type { CustomerAccount } from "../types/account";
import type { CustomerOrder } from "../types/customerOrder";
import * as styles from "../styles/CustomerOrder.module.css";

const placedAt = (isoDate: string) =>
  new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(isoDate));

export function CustomerOrdersPage() {
  const { id } = useOutletContext<CustomerAccount>();
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setOrders(null);
    setHasError(false);
    fetchCustomerOrders(id, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setOrders(result); })
      .catch(() => { if (!controller.signal.aborted) setHasError(true); });
    return () => controller.abort();
  }, [id, revision]);

  async function cancel(orderId: string) {
    setIsCancelling(true);
    setCancelError("");
    try {
      await cancelCustomerOrder(orderId);
      setRevision((value) => value + 1);
    } catch (failure) {
      setCancelError(errorMessage(failure, "Unable to cancel this order. Please try again."));
    } finally {
      setIsCancelling(false);
    }
  }

  const newestFirst = [...(orders ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const sections = [
    { title: "Active orders", orders: newestFirst.filter((order) => isActiveOrder(order.status)) },
    { title: "Past orders", orders: newestFirst.filter((order) => !isActiveOrder(order.status)) },
  ];

  return (
    <main className={styles.page}>
      <h1>My orders</h1>
      {hasError && <Card className={styles.card}>
        <p role="alert">Unable to load your orders.</p>
        <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Try again</Button>
      </Card>}
      {!hasError && orders === null && <p role="status">Loading your orders...</p>}
      {orders?.length === 0 && <p>You haven't placed any orders yet.</p>}
      {cancelError && <p role="alert">{cancelError}</p>}
      {sections.map(({ title, orders: sectionOrders }) => sectionOrders.length > 0 && (
        <section key={title} aria-label={title} className={styles.card}>
          <h2>{title}</h2>
          <ul className={styles.orderList}>
            {sectionOrders.map((order) => (
              <li key={order.order_id}>
                <Card className={styles.orderCard}>
                  <div className={styles.orderCardHeader}>
                    <h3>
                      <Link to={`/orders/${encodeURIComponent(order.order_id)}`}>
                        {order.restaurant_snapshot?.name ?? order.restaurant_id}
                      </Link>
                    </h3>
                    <Badge tone={orderStatusTone(order.status)}>{statusLabel(order.status)}</Badge>
                  </div>
                  <p className={styles.muted}>{placedAt(order.created_at)}</p>
                  <p>{order.items.map((item) => `${item.quantity}× ${item.name}`).join(", ")}</p>
                  <p><strong>{order.currency ? formatPrice(order.total, order.currency) : order.total}</strong></p>
                  {canCustomerCancel(order.status) && (
                    <Button variant="linkDanger" disabled={isCancelling} onClick={() => void cancel(order.order_id)}>
                      Cancel order
                    </Button>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Link to="/restaurants">Continue shopping</Link>
    </main>
  );
}
