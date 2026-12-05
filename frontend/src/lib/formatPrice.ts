/** A price string from the backend ("12.50") as money in the menu's currency, e.g. "$12.50". */
export function formatPrice(price: string | number, currency: string): string {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(Number(price));
}
