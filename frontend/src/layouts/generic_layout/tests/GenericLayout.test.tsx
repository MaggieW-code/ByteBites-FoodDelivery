// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within, act, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { GenericLayout } from "../GenericLayout";
import { getCurrentAccount } from "../../../api/accounts";
import { clearAccessToken, saveAccessToken, SESSION_EXPIRED_EVENT } from "../../../api/client";
import { useCart } from "../../../hooks/useCart";
import type { CartResponse } from "../../../types/cart";
import type { Account } from "../../../types/account";

vi.mock("../../../api/accounts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/accounts")>()),
  getCurrentAccount: vi.fn(),
}));
const mockGetCurrentAccount = vi.mocked(getCurrentAccount);

const cara: Account = {
  id: "cust_001", full_name: "Cara Customer", email: "cara@example.com", phone: "+12505550100",
  is_active: true, role: "customer", delivery_addresses: [],
};

const renderLayout = (path = "/restaurants", content = <p>Page content</p>) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <GenericLayout>{content}</GenericLayout>
    </MemoryRouter>,
  );

const cartResponse = (quantity: number, customerId = cara.id): CartResponse => ({
  id: "cart-1", customer_id: customerId, restaurant_id: quantity ? "rest_001" : null,
  items: quantity ? [{ menu_item_id: "item_001", quantity }] : [],
  status: "active", subtotal: "8.35", total: "9.20",
});

const mockFetch = vi.fn<typeof fetch>();
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

beforeEach(() => {
  mockFetch.mockReset().mockImplementation(async () => response(cartResponse(0)));
  vi.stubGlobal("fetch", mockFetch);
  mockGetCurrentAccount.mockReset();
  clearAccessToken();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("GenericLayout header", () => {
  it("shows only the logo and the page when signed out", () => {
    renderLayout("/account");

    expect(screen.getByText("Byte")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "ByteBites" })).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(screen.getByText("Page content")).toBeTruthy();
    expect(mockGetCurrentAccount).not.toHaveBeenCalled();
  });

  it("shows the Discover and Account tabs, the user's name and Sign out when signed in", async () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue(cara);
    renderLayout();

    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual(["Discover", "Account"]);
    expect(await screen.findByText("Cara Customer")).toBeTruthy();
    expect((await screen.findByRole("link", { name: "Cart (0)" })).getAttribute("href")).toBe("/cart");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("adds a Manage tab for restaurant owners only", async () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue({
      id: "own_001", full_name: "Omar Owner", email: "omar@example.com", phone: "+12505550101",
      is_active: true, role: "restaurant_owner", owned_restaurant_ids: [],
    });
    renderLayout();

    expect((await screen.findByRole("link", { name: "Manage" })).getAttribute("href")).toBe("/manage/restaurants");
  });

  it("has no Manage tab for customers", async () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue(cara);
    renderLayout();

    await screen.findByText("Cara Customer");
    expect(screen.queryByRole("link", { name: "Manage" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Reports" })).toBeNull();
  });

  it("adds a Reports tab for admins only", async () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue({
      id: "admin_001", full_name: "Ada Admin", email: "ada@example.com", phone: "+12505550102",
      is_active: true, role: "admin",
    });
    renderLayout();

    expect((await screen.findByRole("link", { name: "Reports" })).getAttribute("href")).toBe("/reports");
    expect(screen.queryByRole("link", { name: "Manage" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Cart/ })).toBeNull();
  });

  it("marks the tab for the current page", () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue(cara);
    renderLayout("/profile");

    expect(screen.getByRole("link", { name: "Account" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Discover" }).getAttribute("aria-current")).toBeNull();
  });
});

function SignInPage() {
  const from = (useLocation().state as { from?: string } | null)?.from;
  return <p>Sign-in page, from {from}</p>;
}

describe("GenericLayout session expiry", () => {
  it("an expired session sends you to sign in, remembering the page", () => {
    saveAccessToken("abc");
    mockGetCurrentAccount.mockResolvedValue(cara);
    render(
      <MemoryRouter initialEntries={["/profile"]}>
        <GenericLayout>
          <Routes>
            <Route path="/profile" element={<p>Profile page</p>} />
            <Route path="/account" element={<SignInPage />} />
          </Routes>
        </GenericLayout>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Account" })).toBeTruthy();

    act(() => {
      clearAccessToken();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    });

    expect(screen.getByText("Sign-in page, from /profile")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
});

function CartControls() {
  const { cart, isPending, error, refreshCart, addItem, updateItem, removeItem, clearCart } = useCart();
  return (
    <>
      <p>{cart ? `Subtotal ${cart.subtotal}, total ${cart.total}` : "No cart"}</p>
      {isPending && <p>Cart request pending</p>}
      {error && <p role="alert">{error}</p>}
      <button onClick={() => void refreshCart()}>Reload cart</button>
      <button onClick={() => {
        void addItem("rest_001", { menu_item_id: "item_001", quantity: 2 });
        void addItem("rest_001", { menu_item_id: "item_001", quantity: 2 });
      }}>Add</button>
      <button onClick={() => void updateItem("item_001", { quantity: 3 })}>Update</button>
      <button onClick={() => void removeItem("item_001")}>Remove</button>
      <button onClick={() => void clearCart()}>Clear</button>
    </>
  );
}

describe("Shared customer cart", () => {
  it("restores cart quantities from the server after the layout remounts", async () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue(cara);
    mockFetch
      .mockResolvedValueOnce(response(cartResponse(2)))
      .mockResolvedValueOnce(response(cartResponse(4)));

    const initial = renderLayout();
    await screen.findByText("Cart (2)");
    initial.unmount();

    renderLayout();
    await screen.findByText("Cart (4)");
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("loads once for both consumers and applies each authenticated mutation response", async () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue(cara);
    mockFetch
      .mockResolvedValueOnce(response(cartResponse(1)))
      .mockResolvedValueOnce(response({ ...cartResponse(2), subtotal: "15.50", total: "18.40" }))
      .mockResolvedValueOnce(response(cartResponse(3)))
      .mockResolvedValueOnce(response(cartResponse(0)))
      .mockResolvedValueOnce(response(cartResponse(0)));
    renderLayout("/restaurants", <CartControls />);

    await screen.findByText("Cart (1)");
    expect(screen.getByText("Subtotal 8.35, total 9.20")).toBeTruthy();
    expect(mockFetch).toHaveBeenCalledTimes(1);

    for (const [button, itemCount, requestCount] of [
      ["Add", 2, 2], ["Update", 3, 3], ["Remove", 0, 4], ["Clear", 0, 5],
    ] as const) {
      act(() => screen.getByRole("button", { name: button }).click());
      expect(screen.getByText("Cart request pending")).toBeTruthy();
      await screen.findByText(`Cart (${itemCount})`);
      await waitFor(() => expect(screen.queryByText("Cart request pending")).toBeNull());
      expect(mockFetch).toHaveBeenCalledTimes(requestCount);
      if (button === "Add") expect(screen.getByText("Subtotal 15.50, total 18.40")).toBeTruthy();
    }

    expect(mockFetch.mock.calls.map(([url, options]) => [
      new URL(String(url)).pathname + new URL(String(url)).search,
      options?.method ?? "GET",
      options?.body,
      new Headers(options?.headers).get("Authorization"),
    ])).toEqual([
      ["/cart", "GET", undefined, "Bearer token-1"],
      ["/cart/items?restaurant_id=rest_001", "POST", '{"menu_item_id":"item_001","quantity":2}', "Bearer token-1"],
      ["/cart/items/item_001", "PATCH", '{"quantity":3}', "Bearer token-1"],
      ["/cart/items/item_001", "DELETE", undefined, "Bearer token-1"],
      ["/cart", "DELETE", undefined, "Bearer token-1"],
    ]);
  });

  it("keeps the latest cart when an old request returns 401, then clears it on current-session expiry", async () => {
    renderLayout("/restaurants", <CartControls />);
    let finishOldRequest!: (value: Response) => void;
    mockFetch.mockImplementationOnce(() => new Promise((resolve) => { finishOldRequest = resolve; }));
    mockGetCurrentAccount.mockResolvedValueOnce(cara);
    act(() => saveAccessToken("old-token"));
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));

    mockGetCurrentAccount.mockResolvedValueOnce({ ...cara, id: "cust_002" });
    mockFetch.mockResolvedValueOnce(response(cartResponse(2, "cust_002")));
    act(() => saveAccessToken("new-token"));
    await screen.findByText("Cart (2)");
    expect(mockFetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await act(async () => finishOldRequest(response({ detail: "Expired" }, 401)));
    expect(screen.getByText("Cart (2)")).toBeTruthy();

    mockFetch.mockResolvedValueOnce(response({ detail: "Expired" }, 401));
    act(() => screen.getByRole("button", { name: "Clear" }).click());
    await screen.findByText("No cart");
    expect(screen.queryByText("Cart (2)")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("preserves the confirmed cart on error, supports reloading, and resets on sign-out", async () => {
    saveAccessToken("token-1");
    mockGetCurrentAccount.mockResolvedValue(cara);
    mockFetch
      .mockResolvedValueOnce(response(cartResponse(4)))
      .mockResolvedValueOnce(response({ detail: "Item unavailable" }, 409))
      .mockResolvedValueOnce(response(cartResponse(5)))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    renderLayout("/restaurants", <CartControls />);

    await screen.findByText("Cart (4)");
    act(() => screen.getByRole("button", { name: "Add" }).click());
    expect((await screen.findByRole("alert")).textContent).toBe("Item unavailable");
    expect(screen.getByText("Cart (4)")).toBeTruthy();

    act(() => screen.getByRole("button", { name: "Reload cart" }).click());
    await screen.findByText("Cart (5)");
    expect(screen.queryByRole("alert")).toBeNull();

    act(() => screen.getByRole("button", { name: "Sign out" }).click());
    await screen.findByText("No cart");
    expect(screen.queryByText("Cart (5)")).toBeNull();
  });
});
