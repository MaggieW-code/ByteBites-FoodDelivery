import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router-dom";
import { ApiError, errorMessage } from "../api/client";
import { addMyAddress } from "../api/accounts";
import { placeOrder } from "../api/customerOrders";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Field } from "../components/Field";
import { useCart } from "../hooks/useCart";
import { useMenu } from "../hooks/useMenu";
import { useMyProfile } from "../hooks/useMyProfile";
import { useRestaurant } from "../hooks/useRestaurant";
import { formatPrice } from "../lib/formatPrice";
import type { DeliveryAddress } from "../types/account";
import type { CartResponse } from "../types/cart";
import type { CheckoutRequest } from "../types/customerOrder";
import * as styles from "../styles/CustomerOrder.module.css";

export function CheckoutPage() {
  const { cart, hasLoadedCart, error, refreshCart } = useCart();
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  if (placedOrderId) {
    return <Navigate to={`/orders/${encodeURIComponent(placedOrderId)}/confirmation`} replace />;
  }
  if (hasLoadedCart && (!cart?.restaurant_id || !cart.items.length || cart.unavailable_item_ids?.length)) {
    return <Navigate to="/cart" replace />;
  }

  return (
    <main className={styles.page}>
      <h1>Checkout</h1>
      {cart?.restaurant_id && cart.items.length > 0 ? (
        <CheckoutForm key={cart.id} cart={cart} restaurantId={cart.restaurant_id} onOrderPlaced={setPlacedOrderId} />
      ) : error ? (
        <Card className={styles.card}>
          <p role="alert">Unable to load checkout.</p>
          <Button variant="secondary" onClick={() => void refreshCart()}>Try again</Button>
        </Card>
      ) : <p role="status">Loading checkout...</p>}
      <Link to="/cart">Back to cart</Link>
    </main>
  );
}

type CheckoutFormProps = {
  cart: CartResponse;
  restaurantId: string;
  onOrderPlaced: (orderId: string) => void;
};

function CheckoutForm({ cart, restaurantId, onOrderPlaced }: CheckoutFormProps) {
  // Fresh from GET /customers/me, so an address added this session shows up without a reload
  const { state: profileState, setProfile } = useMyProfile();
  const addresses = profileState.status === "loaded" ? profileState.profile.delivery_addresses : [];
  const { refreshCart, isPending: isCartPending } = useCart();
  const { menu, error: menuError, retry: retryMenu } = useMenu(restaurantId);
  const { restaurant, error: restaurantError, retry: retryRestaurant } = useRestaurant(restaurantId);
  const [addressId, setAddressId] = useState("");
  const [pendingRequest, setPendingRequest] = useState<CheckoutRequest | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  if (menuError || restaurantError) {
    return (
      <Card className={styles.card}>
        <p role="alert">{menuError || restaurantError}</p>
        <Button variant="secondary" onClick={() => {
          if (menuError) retryMenu();
          if (restaurantError) retryRestaurant();
        }}>Try again</Button>
      </Card>
    );
  }

  if (profileState.status === "error") return <p role="alert">Unable to load your delivery addresses. Please refresh.</p>;
  if (!menu || !restaurant || profileState.status === "loading") return <p role="status">Loading checkout details...</p>;

  const menuItems = new Map(menu.items.map((item) => [item.id, item]));
  const hasUnavailableItems = cart.items.some((item) => !menuItems.get(item.menu_item_id)?.is_available);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || isCartPending || (hasUnavailableItems && !pendingRequest)) return;
    if (!pendingRequest && !addresses.some((address) => address.id === addressId)) {
      setError("Choose a delivery address.");
      return;
    }

    const checkout = pendingRequest ?? { cart_id: cart.id, delivery_address_id: addressId };
    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    try {
      const order = await placeOrder(checkout);
      onOrderPlaced(order.order_id);
      void refreshCart();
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
    <>
      <Card as="section" className={styles.card} aria-labelledby="cart-summary-heading">
        <h2 id="cart-summary-heading">{restaurant.name}</h2>
        <ul className={styles.items}>
          {cart.items.map((item) => {
            const menuItem = menuItems.get(item.menu_item_id);
            return (
              <li key={item.menu_item_id}>
                {menuItem?.name ?? item.menu_item_id} × {item.quantity}
                {!menuItem?.is_available && " (unavailable)"}
              </li>
            );
          })}
        </ul>
        <p><strong>Cart total {formatPrice(cart.total, menu.currency)}</strong></p>
        {hasUnavailableItems && !pendingRequest && <p role="alert">Remove unavailable items from your cart before placing your order.</p>}
      </Card>
      <Card as="section" className={styles.card} aria-labelledby="delivery-heading">
        <h2 id="delivery-heading">Delivery</h2>
        <form onSubmit={submit} className={styles.form}>
          {addresses.length ? (
            <div>
              <label htmlFor="checkout-address">Delivery address</label>
              <select id="checkout-address" value={addressId} required
                disabled={isSubmitting || pendingRequest !== null}
                onChange={(event) => setAddressId(event.target.value)}>
                <option value="">Choose an address</option>
                {addresses.map((address) =>
                  <option key={address.id} value={address.id}>{address.label} · {address.address}</option>,
                )}
              </select>
            </div>
          ) : <p>Add a delivery address to continue.</p>}
          {error && <p role="alert">{error}</p>}
          {isSubmitting && <p role="status">Placing your order...</p>}
          <Button type="submit"
            disabled={isSubmitting || isCartPending || !addresses.length || (hasUnavailableItems && !pendingRequest)}>
            {pendingRequest ? "Retry order" : "Place order"}
          </Button>
        </form>
        {profileState.status === "loaded" && !pendingRequest && (
          <NewAddressForm onAdded={(address) => {
            setProfile({ ...profileState.profile, delivery_addresses: [...addresses, address] });
            setAddressId(address.id);
          }} />
        )}
      </Card>
    </>
  );
}

function NewAddressForm({ onAdded }: { onAdded: (address: DeliveryAddress) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return <Button variant="link" onClick={() => setIsOpen(true)}>Use a new address</Button>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      onAdded(await addMyAddress({ label: String(form.get("label")).trim(), address: String(form.get("address")).trim() }));
      setIsOpen(false);
    } catch (failure) {
      setError(errorMessage(failure, "Unable to save this address. Please try again."));
    }
  }

  return (
    <form onSubmit={submit} className={styles.form} aria-label="New delivery address">
      <Field id="checkout-new-label" name="label" label="Label" placeholder="Home" required />
      <Field id="checkout-new-address" name="address" label="Address" required />
      {error && <p role="alert">{error}</p>}
      <div className={styles.links}>
        <Button type="submit">Save address</Button>
        <Button variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
