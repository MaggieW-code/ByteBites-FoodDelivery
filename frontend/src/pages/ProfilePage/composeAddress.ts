export type AddressParts = { street: string; city: string; postalCode: string };

/** One address line from its parts, as the backend stores it: "123 Main St, Kelowna, V1Y 1A1". Blank parts are skipped. */
export function composeAddress({ street, city, postalCode }: AddressParts): string {
  return [street, city, postalCode.toUpperCase()]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
}
