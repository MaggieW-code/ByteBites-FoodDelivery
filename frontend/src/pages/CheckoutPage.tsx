import { Link, Navigate } from "react-router-dom";
import { useCart } from "../hooks/useCart";

export function CheckoutPage() {
  const { cart, isPending } = useCart();

  if (!cart && isPending) return <main><p role="status">Loading cart…</p></main>;
  if (!cart?.items.length || cart.unavailable_item_ids?.length) return <Navigate to="/cart" replace />;

  return (
    <main>
      <h1>Checkout</h1>
      <p>Checkout is coming soon.</p>
      <Link to="/cart">Back to cart</Link>
    </main>
  );
}
