import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { ApiError } from "../api/client";
import { placeOrder } from "../api/customerOrders";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { useCheckoutPreview } from "../hooks/useCheckoutPreview";
import type { CustomerAccount } from "../types/account";
import type { CheckoutRequest } from "../types/customerOrder";
import { formatPrice } from "./RestaurantPage/formatPrice";
import * as styles from "../styles/CustomerOrder.module.css";

export function CheckoutPage() {
  const account = useOutletContext<CustomerAccount>();
  const navigate = useNavigate();
  const [revision, setRevision] = useState(0);
  const preview = useCheckoutPreview(revision);
  const [addressId, setAddressId] = useState("");
  const [pendingRequest, setPendingRequest] = useState<CheckoutRequest | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const unavailableItems = new Set(preview.status === "ready" ? preview.cart.unavailable_item_ids : []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || preview.status !== "ready" || unavailableItems.size > 0) return;
    if (!pendingRequest && !account.delivery_addresses.some((address) => address.id === addressId)) {
      setError("Choose a delivery address.");
      return;
    }

    const checkout = pendingRequest ?? { cart_id: preview.cart.id, delivery_address_id: addressId };
    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      const order = await placeOrder(checkout);
      navigate(`/orders/${encodeURIComponent(order.order_id)}/confirmation`, { replace: true });
    } catch (failure) {
      const isUncertain = !(failure instanceof ApiError) || failure.status >= 500;
      setPendingRequest(isUncertain ? checkout : null);
      setError(isUncertain
        ? "We couldn't confirm your order. Retry with the same cart and address."
        : typeof failure.detail === "string" ? failure.detail
        : failure.fieldErrors.delivery_address_id ?? "Check your cart and delivery address, then try again.");
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <h1>Checkout</h1>
      {preview.status === "loading" && <p role="status">Loading checkout...</p>}
      {preview.status === "error" && <Card className={styles.card}>
        <p role="alert">Unable to load checkout.</p>
        <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Try again</Button>
      </Card>}
      {preview.status === "empty" && <Card className={styles.card}>
        <p>Your cart is empty.</p>
        <Link to="/restaurants">Find a restaurant</Link>
      </Card>}
      {preview.status === "ready" && (
        <>
          <Card as="section" className={styles.card} aria-labelledby="cart-summary-heading">
            <h2 id="cart-summary-heading">{preview.restaurant.name}</h2>
            <ul className={styles.items}>
              {preview.cart.items.map((item) => {
                const menuItem = preview.menu.items.find((entry) => entry.id === item.menu_item_id);
                return (
                  <li key={item.menu_item_id}>
                    {menuItem?.name ?? item.menu_item_id} × {item.quantity}
                    {unavailableItems.has(item.menu_item_id) && " (unavailable)"}
                  </li>
                );
              })}
            </ul>
            <p><strong>Cart total {formatPrice(preview.cart.total, preview.menu.currency)}</strong></p>
            {unavailableItems.size > 0 && <p role="alert">Remove unavailable items from your cart before placing your order.</p>}
          </Card>
          <Card as="section" className={styles.card} aria-labelledby="delivery-heading">
            <h2 id="delivery-heading">Delivery</h2>
            <form onSubmit={submit} className={styles.form}>
              {account.delivery_addresses.length ? (
                <div>
                  <label htmlFor="checkout-address">Delivery address</label>
                  <select id="checkout-address" value={addressId} required
                    disabled={isSubmitting || pendingRequest !== null}
                    onChange={(event) => setAddressId(event.target.value)}>
                    <option value="">Choose an address</option>
                    {account.delivery_addresses.map((address) =>
                      <option key={address.id} value={address.id}>{address.label} · {address.address}</option>,
                    )}
                  </select>
                </div>
              ) : <p>Add a delivery address in <Link to="/profile">your account</Link> to continue.</p>}
              {error && <p role="alert">{error}</p>}
              {isSubmitting && <p role="status">Placing your order...</p>}
              <Button type="submit" disabled={isSubmitting || !account.delivery_addresses.length || unavailableItems.size > 0}>
                {pendingRequest ? "Retry order" : "Place order"}
              </Button>
            </form>
          </Card>
        </>
      )}
    </main>
  );
}
