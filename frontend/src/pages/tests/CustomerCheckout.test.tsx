// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveAccessToken } from "../../api/client";
import { GenericLayout } from "../../layouts/generic_layout/GenericLayout";
import { RequireRole, RequireSignIn } from "../../routes/RequireSignIn";
import type { CustomerAccount } from "../../types/account";
import type { CustomerOrder } from "../../types/customerOrder";
import { CartPage } from "../CartPage";
import { CheckoutPage } from "../CheckoutPage";
import { CustomerOrderPage } from "../CustomerOrderPage";
import { CustomerOrdersPage } from "../CustomerOrdersPage";

const address = { id: "addr_001", label: "Home", address: "12 Main Street" };
const account: CustomerAccount = {
  id: "cust_001", full_name: "Demo Customer", email: "demo@example.com",
  phone: "2505551234", is_active: true, role: "customer", delivery_addresses: [address],
};
const cart = {
  id: "cart_001", restaurant_id: "rest_001", items: [{ menu_item_id: "item_001", quantity: 2 }], total: "25.00",
};
const order: CustomerOrder = {
  order_id: "order_001", customer_id: account.id, restaurant_id: "rest_001",
  restaurant_snapshot: { name: "Burger Craft", address: "30 Main Street" },
  delivery_address: address, currency: "CAD",
  items: [{ item_id: "item_001", name: "Classic Burger", quantity: 2, unit_price: "12.50", line_total: "25.00" }],
  total: "25.00", status: "placed", created_at: "2026-12-04T12:00:00Z",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function stubApi(overrides: Record<string, () => Response | Promise<Response>> = {}) {
  const defaults = {
    "GET /auth/me": () => json(account),
    "GET /customers/me": () => json(account),
    "GET /cart": () => json(cart),
    "GET /restaurants/rest_001": () => json({ name: "Burger Craft" }),
    "GET /restaurants/rest_001/menu": () => json({ currency: "CAD", items: [{ id: "item_001", name: "Classic Burger", is_available: true }] }),
    "POST /checkout": () => json(order, 201),
    "GET /orders/order_001": () => json(order),
    "GET /customers/cust_001/orders": () => json([order]),
    ...overrides,
  };
  const fetch = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://localhost");
    const key = `${init?.method ?? "GET"} ${url.pathname}`;
    const response = defaults[key as keyof typeof defaults];
    if (!response) throw new Error(`Unexpected request ${key}`);
    return response();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

function showRoute(path = "/checkout") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <GenericLayout>
      <Routes>
        <Route path="/account" element={<h1>Sign in</h1>} />
        <Route element={<RequireSignIn />}>
          <Route element={<RequireRole role="customer" />}>
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/orders" element={<CustomerOrdersPage />} />
            <Route path="/orders/:orderId" element={<CustomerOrderPage />} />
            <Route path="/orders/:orderId/confirmation" element={<CustomerOrderPage isConfirmation />} />
          </Route>
        </Route>
      </Routes>
      </GenericLayout>
    </MemoryRouter>,
  );
}

async function selectAddress() {
  const select = await screen.findByLabelText("Delivery address");
  fireEvent.change(select, { target: { value: address.id } });
  return select;
}

function checkoutCalls(fetch: ReturnType<typeof stubApi>) {
  return fetch.mock.calls.filter(([url, init]) => url.endsWith("/checkout") && init?.method === "POST");
}

beforeEach(() => saveAccessToken("test-customer-token"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("customer checkout and order confirmation", () => {
  it("displays the cart, submits once, and reads confirmation and order details from the API", async () => {
    let finishCheckout!: (response: Response) => void;
    const response = new Promise<Response>((resolve) => { finishCheckout = resolve; });
    let hasCheckedOut = false;
    const fetch = stubApi({
      "GET /cart": () => hasCheckedOut ? json({ detail: "No active cart" }, 404) : json(cart),
      "POST /checkout": async () => {
        const result = await response;
        hasCheckedOut = true;
        return result;
      },
    });
    showRoute();
    await selectAddress();
    expect(screen.getByRole("heading", { name: "Burger Craft" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cart (2)" })).toBeTruthy();
    expect(screen.getByText(/Classic Burger.*2/)).toBeTruthy();
    expect(screen.getByText(/Cart total.*25.00/)).toBeTruthy();
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Place order" });
    fireEvent.submit(button.form!);
    fireEvent.submit(button.form!);
    expect(button.disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("Placing your order");
    expect(checkoutCalls(fetch)).toHaveLength(1);
    expect(JSON.parse(checkoutCalls(fetch)[0][1]!.body as string)).toEqual({
      cart_id: cart.id, delivery_address_id: address.id,
    });
    expect(checkoutCalls(fetch)[0][1]?.headers).toMatchObject({ Authorization: "Bearer test-customer-token" });
    await act(async () => finishCheckout(json(order, 201)));
    expect(await screen.findByRole("heading", { name: "Order placed" })).toBeTruthy();
    expect(screen.getByText(order.order_id)).toBeTruthy();
    expect(await screen.findByRole("link", { name: "Cart (0)" })).toBeTruthy();
    expect(screen.getByText(address.address)).toBeTruthy();
    expect(screen.getByText(/Final total.*25.00/)).toBeTruthy();
    expect(screen.queryByText(/Payment/)).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "View order" }));
    expect(await screen.findByRole("heading", { name: "Order details" })).toBeTruthy();
    expect(checkoutCalls(fetch)).toHaveLength(1);
  });

  it("reloads order confirmation from its URL without posting checkout", async () => {
    const fetch = stubApi();
    showRoute("/orders/order_001/confirmation");
    expect(await screen.findByRole("heading", { name: "Order placed" })).toBeTruthy();
    expect(checkoutCalls(fetch)).toHaveLength(0);
    fireEvent.click(screen.getByRole("link", { name: "My orders" }));
    const active = within(await screen.findByRole("region", { name: "Active orders" }));
    expect(active.getByRole("link", { name: "Burger Craft" }).getAttribute("href")).toBe("/orders/order_001");
    expect(active.getByText("2× Classic Burger")).toBeTruthy();
    expect(active.getByText("$25.00")).toBeTruthy();
  });

  it("shows order progress and lets the customer cancel while it is placed", async () => {
    let current = order;
    const fetch = stubApi({
      "GET /orders/order_001": () => json(current),
      "POST /orders/order_001/cancel": () => json(current = { ...order, status: "cancelled" }),
    });
    showRoute("/orders/order_001");
    const progress = within(await screen.findByRole("list", { name: "Order progress" }));
    expect(progress.getByText("Placed").getAttribute("aria-current")).toBe("step");
    fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));
    expect(await screen.findByText("Cancelled")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Order progress" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel order" })).toBeNull();
    expect(fetch.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
  });

  it("splits order history into active and past, and cancels from the list", async () => {
    const delivered = { ...order, order_id: "order_002", status: "delivered", created_at: "2026-12-01T12:00:00Z" };
    let current = order;
    stubApi({
      "GET /customers/cust_001/orders": () => json([delivered, current]),
      "POST /orders/order_001/cancel": () => json(current = { ...order, status: "cancelled" }),
    });
    showRoute("/orders");
    const active = within(await screen.findByRole("region", { name: "Active orders" }));
    const past = within(screen.getByRole("region", { name: "Past orders" }));
    expect(past.getByText("Delivered")).toBeTruthy();
    expect(past.queryByRole("button", { name: "Cancel order" })).toBeNull();
    fireEvent.click(active.getByRole("button", { name: "Cancel order" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Active orders" })).toBeNull());
    expect(within(screen.getByRole("region", { name: "Past orders" })).getAllByRole("listitem")).toHaveLength(2);
  });

  it("adds a new address during checkout and selects it", async () => {
    const work = { id: "addr_002", label: "Work", address: "9 Office Road" };
    const fetch = stubApi({ "POST /customers/me/addresses": () => json(work, 201) });
    showRoute();
    fireEvent.click(await screen.findByRole("button", { name: "Use a new address" }));
    const form = within(screen.getByRole("form", { name: "New delivery address" }));
    expect(form.getByLabelText<HTMLInputElement>("Label").required).toBe(true);
    fireEvent.change(form.getByLabelText("Label"), { target: { value: " Work " } });
    fireEvent.change(form.getByLabelText("Address"), { target: { value: "9 Office Road" } });
    fireEvent.submit(form.getByRole("button", { name: "Save address" }).closest("form")!);
    const select = await screen.findByLabelText<HTMLSelectElement>("Delivery address");
    await waitFor(() => expect(select.value).toBe("addr_002"));
    const saved = fetch.mock.calls.find(([url, init]) => String(url).endsWith("/customers/me/addresses") && init?.method === "POST");
    expect(JSON.parse(String(saved?.[1]?.body))).toEqual({ label: "Work", address: "9 Office Road" });
  });

  it("retries an uncertain checkout with the original cart and address IDs", async () => {
    const place = vi.fn().mockImplementationOnce(() => json({ detail: "Storage unavailable" }, 503))
      .mockImplementationOnce(() => json(order, 201));
    const fetch = stubApi({ "POST /checkout": place });
    showRoute();
    const select = await selectAddress();
    fireEvent.click(screen.getByRole("button", { name: "Place order" }));
    expect((await screen.findByRole("alert")).textContent).toContain("same cart and address");
    expect((select as HTMLSelectElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Retry order" }));
    expect(await screen.findByRole("heading", { name: "Order placed" })).toBeTruthy();
    const calls = checkoutCalls(fetch);
    expect(calls).toHaveLength(2);
    expect(calls[0][1]?.body).toBe(calls[1][1]?.body);
  });

  it("requires a delivery address and shows a checkout conflict", async () => {
    const fetch = stubApi({ "POST /checkout": () => json({ detail: "Cart contains unavailable items" }, 409) });
    showRoute();
    const button = await screen.findByRole<HTMLButtonElement>("button", { name: "Place order" });
    fireEvent.submit(button.form!);
    expect(screen.getByRole("alert").textContent).toBe("Choose a delivery address.");
    expect(checkoutCalls(fetch)).toHaveLength(0);
    const select = await selectAddress();
    fireEvent.click(button);
    expect((await screen.findByRole("alert")).textContent).toBe("Cart contains unavailable items");
    expect((select as HTMLSelectElement).disabled).toBe(false);
  });

  it("offers an address added after sign-in without a reload", async () => {
    stubApi({ "GET /auth/me": () => json({ ...account, delivery_addresses: [] }) });
    showRoute();
    const select = await screen.findByLabelText("Delivery address");
    expect(within(select).getByRole("option", { name: "Home · 12 Main Street" })).toBeTruthy();
    expect(screen.queryByText(/Add a delivery address/)).toBeNull();
  });

  it("shows loading, then the empty state for the read-only cart API", async () => {
    let finishCart!: (response: Response) => void;
    const response = new Promise<Response>((resolve) => { finishCart = resolve; });
    stubApi({ "GET /cart": () => response });
    showRoute();
    expect(await screen.findByText("Loading checkout...")).toBeTruthy();
    await act(async () => finishCart(json({ detail: "No active cart" }, 404)));
    expect(await screen.findByRole("heading", { name: "Your cart" })).toBeTruthy();
    expect(await screen.findByText("Your cart is empty.")).toBeTruthy();
  });

  it("sends customers back to their cart when an item is marked unavailable", async () => {
    const fetch = stubApi({ "GET /cart": () => json({ ...cart, total: "0.00", unavailable_item_ids: ["item_001"] }) });
    showRoute();
    expect(await screen.findByRole("heading", { name: "Your cart" })).toBeTruthy();
    expect(await screen.findByText("Unavailable")).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Proceed to Checkout" }).disabled).toBe(true);
    expect(checkoutCalls(fetch)).toHaveLength(0);
  });

  it("shows confirmation even when refreshing the cart fails", async () => {
    const getCart = vi.fn().mockImplementationOnce(() => json(cart))
      .mockImplementationOnce(() => json({ detail: "Cart unavailable" }, 503));
    const fetch = stubApi({ "GET /cart": getCart });
    showRoute();
    await selectAddress();
    fireEvent.click(screen.getByRole("button", { name: "Place order" }));
    expect(await screen.findByRole("heading", { name: "Order placed" })).toBeTruthy();
    await waitFor(() => expect(getCart).toHaveBeenCalledTimes(2));
    expect(checkoutCalls(fetch)).toHaveLength(1);
  });

  it("can recover from a failure loading the cart", async () => {
    const getCart = vi.fn().mockImplementationOnce(() => json({ detail: "Unavailable" }, 503))
      .mockImplementationOnce(() => json(cart));
    stubApi({ "GET /cart": getCart });
    showRoute();
    expect(await screen.findByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByLabelText("Delivery address")).toBeTruthy();
  });

  it("redirects when the session expires while loading the cart", async () => {
    const fetch = stubApi({ "GET /cart": () => json({ detail: "Expired" }, 401) });
    showRoute();
    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeTruthy();
    expect(localStorage.getItem("bytebites.access_token")).toBeNull();
    expect(checkoutCalls(fetch)).toHaveLength(0);
  });

  it("refuses checkout for an administrator", async () => {
    const fetch = stubApi({ "GET /auth/me": () => json({ ...account, role: "admin" }) });
    showRoute();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(fetch.mock.calls.some(([path]) => path.endsWith("/cart"))).toBe(false);
  });
});
