import type { CurrencyRevenue, RestaurantRevenue } from "../../types/report";

// Money arrives as decimal strings. Aggregate integer cents to preserve the API's precision.
function toCents(amount: string): bigint {
  const [coefficient, exponent = "0"] = amount.toLowerCase().split("e");
  const [whole, fractional = ""] = coefficient.split(".");
  const digits = BigInt(whole + fractional);
  const places = 2 + Number(exponent) - fractional.length;
  return places >= 0 ? digits * 10n ** BigInt(places) : digits / 10n ** BigInt(-places);
}

function fromCents(cents: bigint): string {
  return (cents / 100n).toString() + "." + (cents % 100n).toString().padStart(2, "0");
}

export function getRevenueSummary(restaurants: RestaurantRevenue[], deliveredOrders: number) {
  const totals = new Map<string | null, bigint>();
  for (const restaurant of restaurants) {
    if (restaurant.delivered_orders === 0) continue;
    for (const { currency, amount } of restaurant.revenue) {
      totals.set(currency, (totals.get(currency) ?? 0n) + toCents(amount));
    }
  }

  const revenue: CurrencyRevenue[] = [...totals]
    .sort(([first], [second]) => (first ?? "").localeCompare(second ?? ""))
    .map(([currency, cents]) => ({ amount: fromCents(cents), currency }));

  let average: CurrencyRevenue | null = null;
  if (totals.size === 1 && deliveredOrders > 0) {
    const [[currency, cents]] = totals;
    const count = BigInt(deliveredOrders);
    average = { amount: fromCents((cents + count / 2n) / count), currency };
  }
  return { revenue, average };
}
