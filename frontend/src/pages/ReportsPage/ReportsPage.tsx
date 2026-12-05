import { Badge } from "../../components/Badge";
import { Card } from "../../components/Card";
import { useOrderReports } from "../../hooks/useOrderReports";
import type { CurrencyRevenue, OrderReports, OrderStatus } from "../../types/report";
import * as styles from "../../styles/Dashboard.module.css";
import { getRevenueSummary } from "./revenueSummary";

const statusLabels: Record<OrderStatus, string> = {
  placed: "Placed",
  preparing: "Preparing",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function formatAmount({ amount, currency }: CurrencyRevenue): string {
  return currency ? amount + " " + currency : amount;
}

function formatRevenue(revenue: CurrencyRevenue[]): string {
  return revenue.map(formatAmount).join(", ");
}

function formatPercent(count: number, total: number): string {
  return total ? (100 * count / total).toFixed(0) + "%" : "0%";
}

export function ReportsPage() {
  const state = useOrderReports();
  return (
    <main className={styles.page}>
      <header>
        <h1 className={styles.title}>Order reports</h1>
      </header>
      {state.status === "loading" && <p role="status" className={styles.note}>Loading order reports...</p>}
      {state.status === "error" && <p role="alert" className={styles.alert}>{state.message}</p>}
      {state.status === "ready" && <ReportResults reports={state.reports} />}
    </main>
  );
}

function ReportResults({ reports }: { reports: OrderReports }) {
  const { revenue_by_restaurant, most_ordered_items, order_counts_by_status: counts } = reports;
  const totalOrders = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const { revenue, average } = getRevenueSummary(revenue_by_restaurant, counts.delivered);
  const hasMultipleCurrencies = revenue.length > 1;

  return (
    <>
      <section aria-label="Report summary">
        <dl className={styles.metricList}>
          <Card className={styles.card}>
            <dt className={styles.metricLabel}>Total revenue</dt>
            <dd className={styles.metricValue}>
              {revenue.length ? revenue.map((amount) => (
                <span key={amount.currency ?? "unrecorded"} className={styles.metricAmount}>{formatAmount(amount)}</span>
              )) : "0.00"}
            </dd>
          </Card>
          <Card className={styles.card}>
            <dt className={styles.metricLabel}>Average delivered order value</dt>
            <dd className={styles.metricValue}>{average ? formatAmount(average) : hasMultipleCurrencies ? "\u2014" : "0.00"}</dd>
            {hasMultipleCurrencies && <dd className={styles.note}>Multiple currencies</dd>}
          </Card>
          <Card className={styles.card}>
            <dt className={styles.metricLabel}>Delivery rate</dt>
            <dd className={styles.metricValue}>{formatPercent(counts.delivered, totalOrders)}</dd>
            <dd className={styles.note}>{counts.delivered} of {totalOrders} orders</dd>
          </Card>
          <Card className={styles.card}>
            <dt className={styles.metricLabel}>Cancellation rate</dt>
            <dd className={styles.metricValue}>{formatPercent(counts.cancelled, totalOrders)}</dd>
            <dd className={styles.note}>{counts.cancelled} of {totalOrders} orders</dd>
          </Card>
        </dl>
      </section>
      <div className={styles.grid}>
        <Card as="section" className={styles.card} aria-labelledby="report-revenue">
          <h2 id="report-revenue" className={styles.sectionTitle}>Revenue by restaurant</h2>
          {revenue_by_restaurant.length === 0 ? <p className={styles.note}>No restaurants or orders yet.</p> : (
            <div className={styles.tableScroll} role="region" aria-labelledby="report-revenue" tabIndex={0}>
              <table className={styles.table}>
                <thead><tr>
                  <th scope="col">Restaurant</th><th scope="col" className={styles.numeric}>Orders</th>
                  <th scope="col" className={styles.numeric}>Delivered</th><th scope="col" className={styles.numeric}>Revenue</th>
                </tr></thead>
                <tbody>
                  {revenue_by_restaurant.map((restaurant) => (
                    <tr key={restaurant.restaurant_id}>
                      <th scope="row">{restaurant.restaurant_name}</th>
                      <td className={styles.numeric}>{restaurant.total_orders}</td>
                      <td className={styles.numeric}>{restaurant.delivered_orders}</td>
                      <td className={styles.numeric}>{formatRevenue(restaurant.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card as="section" className={styles.card} aria-labelledby="report-statuses">
          <h2 id="report-statuses" className={styles.sectionTitle}>Orders by status</h2>
          <table className={styles.table}>
            <thead><tr><th scope="col">Status</th><th scope="col" className={styles.numeric}>Orders</th></tr></thead>
            <tbody>
              {(Object.keys(statusLabels) as OrderStatus[]).map((status) => (
                <tr key={status}>
                  <th scope="row"><Badge tone={status === "delivered" ? "success" : status === "cancelled" ? "neutral" : "primary"}>
                    {statusLabels[status]}
                  </Badge></th>
                  <td className={styles.numeric}>
                    <div className={styles.statusMeasure}>
                      <span aria-hidden="true" className={styles.track}>
                        <span className={styles.fill} style={{ width: formatPercent(counts[status], totalOrders) }} />
                      </span>
                      {counts[status]}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
      <Card as="section" className={styles.card} aria-labelledby="report-items">
        <h2 id="report-items" className={styles.sectionTitle}>Most ordered items</h2>
        {most_ordered_items.length === 0 ? <p className={styles.note}>No items ordered yet.</p> : (
          <div className={styles.tableScroll} role="region" aria-labelledby="report-items" tabIndex={0}>
            <table className={styles.table}>
              <thead><tr>
                <th scope="col">Item</th><th scope="col">Restaurant ID</th>
                <th scope="col" className={styles.numeric}>Quantity</th><th scope="col" className={styles.numeric}>Revenue</th>
              </tr></thead>
              <tbody>
                {most_ordered_items.map(({ restaurant_id, item_id, name, quantity, revenue: itemRevenue }) => (
                  <tr key={restaurant_id + "/" + item_id}>
                    <th scope="row">{name}</th><td className={styles.identifier}>{restaurant_id}</td>
                    <td className={styles.numeric}>{quantity}</td><td className={styles.numeric}>{formatRevenue(itemRevenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
