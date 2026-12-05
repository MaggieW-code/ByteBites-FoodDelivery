import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { fetchCustomerOrders } from "../api/customerOrders";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import type { CustomerAccount } from "../types/account";
import type { CustomerOrder } from "../types/customerOrder";
import * as styles from "../styles/CustomerOrder.module.css";

export function CustomerOrdersPage() {
  const { id } = useOutletContext<CustomerAccount>();
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setOrders(null);
    setHasError(false);
    fetchCustomerOrders(id, controller.signal)
      .then((result) => { if (!controller.signal.aborted) setOrders(result); })
      .catch(() => { if (!controller.signal.aborted) setHasError(true); });
    return () => controller.abort();
  }, [id, revision]);

  return (
    <main className={styles.page}>
      <h1>Order history</h1>
      {hasError && <Card className={styles.card}>
        <p role="alert">Unable to load your orders.</p>
        <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Try again</Button>
      </Card>}
      {!hasError && orders === null && <p role="status">Loading your orders...</p>}
      {orders?.length === 0 && <p>You haven't placed any orders yet.</p>}
      {orders && orders.length > 0 && <Card className={styles.card}>
        <ul className={styles.items}>
          {orders.map((order) => <li key={order.order_id}>
            <Link to={`/orders/${encodeURIComponent(order.order_id)}`}>
              {order.restaurant_snapshot?.name ?? order.restaurant_id} · {order.order_id}
            </Link>
          </li>)}
        </ul>
      </Card>}
      <Link to="/restaurants">Continue shopping</Link>
    </main>
  );
}
