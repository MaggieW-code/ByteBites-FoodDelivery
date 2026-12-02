import { useOrderReports } from "../hooks/useOrderReports";
import type { OrderStatus } from "../types/report";

const statusLabels: Record<OrderStatus, string> = {
  placed: "Placed",
  preparing: "Preparing",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function ReportsPage() {
  const state = useOrderReports();
  if (state.status === "loading") return <p role="status">Loading order reports…</p>;
  if (state.status === "error") return <p role="alert">{state.message}</p>;
  const { revenue_by_restaurant, most_ordered_items, order_counts_by_status } = state.reports;

  return (
    <main>
      <h2>Order reports</h2>
      <section aria-labelledby="report-revenue">
        <h3 id="report-revenue">Delivered revenue by restaurant</h3>
        {revenue_by_restaurant.length === 0 ? <p>No delivered orders yet.</p> : (
          <table>
            <thead><tr><th scope="col">Restaurant ID</th><th scope="col">Revenue</th></tr></thead>
            <tbody>
              {revenue_by_restaurant.map(({ restaurant_id, revenue }) => (
                <tr key={restaurant_id}><td>{restaurant_id}</td><td>{revenue}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section aria-labelledby="report-items">
        <h3 id="report-items">Most ordered items</h3>
        {most_ordered_items.length === 0 ? <p>No items ordered yet.</p> : (
          <table>
            <thead><tr><th scope="col">Item</th><th scope="col">Restaurant ID</th><th scope="col">Quantity</th></tr></thead>
            <tbody>
              {most_ordered_items.map(({ restaurant_id, item_id, name, quantity }) => (
                <tr key={`${restaurant_id}/${item_id}`}><td>{name}</td><td>{restaurant_id}</td><td>{quantity}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section aria-labelledby="report-statuses">
        <h3 id="report-statuses">Orders by status</h3>
        <table>
          <thead><tr><th scope="col">Status</th><th scope="col">Orders</th></tr></thead>
          <tbody>
            {(Object.keys(statusLabels) as OrderStatus[]).map((status) => (
              <tr key={status}><td>{statusLabels[status]}</td><td>{order_counts_by_status[status]}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
