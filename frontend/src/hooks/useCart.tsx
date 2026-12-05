import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { addCartItem, clearCart, getCart, removeCartItem, updateCartItem } from "../api/cart";
import { ApiError, getAccessToken } from "../api/client";
import type { AddCartItemRequest, CartResponse, UpdateCartItemRequest } from "../types/cart";

type CartRequest = (signal: AbortSignal, publishCart: (cart: CartResponse) => boolean) => Promise<CartResponse | null>;
type CartSession = { token: string; controller: AbortController; isPending: boolean };
type CartState = { cart: CartResponse | null; hasLoadedCart: boolean; isPending: boolean; error: string | null };

const emptyCartState: CartState = { cart: null, hasLoadedCart: false, isPending: false, error: null };

function useCartState(token: string | null) {
  const sessionRef = useRef<CartSession | null>(null);
  const [snapshot, setSnapshot] = useState<{ session: CartSession; state: CartState }>();
  const state = token && snapshot?.session.token === token
    ? snapshot.state
    : { ...emptyCartState, isPending: token !== null };

  const run = useCallback(async (session: CartSession, request: CartRequest) => {
    const { controller, token } = session;
    const isCurrentSession = () => !controller.signal.aborted && getAccessToken() === token;
    if (!isCurrentSession() || session.isPending) return false;

    session.isPending = true;
    const publish = (changes: Partial<CartState>) => {
      setSnapshot((previous) => ({
        session,
        state: { ...(previous?.session === session ? previous.state : emptyCartState), ...changes },
      }));
    };

    publish({ isPending: true, error: null });
    try {
      const cart = await request(controller.signal, (cart) => {
        if (!isCurrentSession()) return false;
        publish({ cart });
        return true;
      });
      if (!isCurrentSession()) return false;
      publish({ cart, hasLoadedCart: true, isPending: false });
      return true;
    } catch (error) {
      if (isCurrentSession()) {
        const message = error instanceof ApiError && typeof error.detail === "string"
          ? error.detail
          : "Could not update your cart. Please try again.";
        publish({ error: message, isPending: false });
      }
      return false;
    } finally {
      session.isPending = false;
    }
  }, []);

  useEffect(() => {
    setSnapshot(undefined);
    if (!token) return;
    const session = { token, controller: new AbortController(), isPending: false };
    sessionRef.current = session;
    // A discarded effect (including Strict Mode's first setup) never starts a request.
    queueMicrotask(() => { void run(session, getCart); });
    return () => {
      session.controller.abort();
      sessionRef.current = null;
    };
  }, [token, run]);

  const submit = (request: CartRequest) => {
    const session = sessionRef.current;
    return session && session.token === token ? run(session, request) : Promise.resolve(false);
  };

  return {
    ...state,
    itemCount: state.cart?.items.reduce((count, item) => count + item.quantity, 0) ?? 0,
    refreshCart: () => submit(getCart),
    addItem: (restaurantId: string, item: AddCartItemRequest) =>
      submit((signal) => addCartItem(restaurantId, item, signal)),
    replaceCart: (restaurantId: string, item: AddCartItemRequest) =>
      submit(async (signal, publishCart) => {
        const clearedCart = await clearCart(signal);
        return publishCart(clearedCart) ? addCartItem(restaurantId, item, signal) : clearedCart;
      }),
    updateItem: (itemId: string, changes: UpdateCartItemRequest) =>
      submit((signal) => updateCartItem(itemId, changes, signal)),
    removeItem: (itemId: string) => submit((signal) => removeCartItem(itemId, signal)),
    clearCart: () => submit(clearCart),
  };
}

const CartContext = createContext<ReturnType<typeof useCartState> | null>(null);

export function CartProvider({ token, children }: { token: string | null; children: ReactNode }) {
  const cart = useCartState(token);
  return <CartContext.Provider value={cart}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart requires a CartProvider");
  return cart;
}
