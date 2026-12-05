// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../App";
import { getCurrentAccount } from "../../api/accounts";
import { addCartItem, clearCart, getCart, removeCartItem, updateCartItem } from "../../api/cart";
import { ApiError, clearAccessToken, saveAccessToken } from "../../api/client";
import { fetchMenu } from "../../api/menus";
import { fetchRestaurantById } from "../../api/restaurants";
import type { CustomerAccount } from "../../types/account";
import type { CartResponse } from "../../types/cart";

vi.mock("../../api/accounts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/accounts")>()),
  getCurrentAccount: vi.fn(),
}));
vi.mock("../../api/cart");
vi.mock("../../api/menus");
vi.mock("../../api/restaurants");

const customer: CustomerAccount = {
  id: "cust_001", full_name: "Demo Customer", email: "customer@example.com", phone: "+12505550100",
  role: "customer", is_active: true, delivery_addresses: [],
};

function cartWithQuantity(quantity: number, restaurantId = "rest_001"): CartResponse {
  return {
    id: "cart_001", customer_id: customer.id, restaurant_id: quantity ? restaurantId : null,
    status: "active", items: quantity ? [{ menu_item_id: "item_001", quantity }] : [],
    subtotal: quantity ? "31.50" : "0.00", total: quantity ? "35.00" : "0.00",
  };
}

function renderRoute(path: string) {
  window.history.replaceState(null, "", path);
  render(<App />);
}

beforeEach(() => {
  vi.resetAllMocks();
  saveAccessToken("customer-token");
  vi.mocked(getCurrentAccount).mockResolvedValue(customer);
  vi.mocked(getCart).mockResolvedValue(cartWithQuantity(2));
  vi.mocked(fetchRestaurantById).mockResolvedValue({
    id: "rest_001", name: "Burger Craft", cuisine: "American", rating: 4.5,
    address: "123 Main Street", is_active: true,
  });
  vi.mocked(fetchMenu).mockResolvedValue({
    restaurant_id: "rest_001", currency: "CAD",
    items: [
      { id: "item_001", name: "Classic Burger", description: "Grilled beef patty", price: "12.50", is_available: true },
      { id: "item_002", name: "Veggie Burger", description: "Black bean patty", price: "11.00", is_available: false },
    ],
  });
});

afterEach(() => {
  cleanup();
  clearAccessToken();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Customer cart flow", () => {
  it("shows the expected no-active-cart 404 as empty and allows a first item", async () => {
    const cartApi = await vi.importActual<typeof import("../../api/cart")>("../../api/cart");
    vi.mocked(getCart).mockImplementation(cartApi.getCart);
    const fetchCart = vi.fn(async (_url: string, _options?: RequestInit) => new Response(
      JSON.stringify({ detail: "No active cart" }), { status: 404 },
    ));
    vi.stubGlobal("fetch", fetchCart);
    vi.mocked(addCartItem).mockResolvedValue(cartWithQuantity(1));
    renderRoute("/cart");

    expect(await screen.findByText("Your cart is empty.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Cart (0)" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchCart).toHaveBeenCalledOnce();
    expect(fetchCart.mock.calls[0][1]?.method).toBeUndefined();

    cleanup();
    renderRoute("/restaurants/rest_001");
    const burger = (await screen.findByText("Classic Burger")).closest("li")!;
    const addButton = within(burger).getByRole<HTMLButtonElement>("button", { name: "Add to Cart" });
    expect(addButton.disabled).toBe(false);
    fireEvent.click(addButton);
    expect(await screen.findByRole("link", { name: "Cart (1)" })).toBeTruthy();
  });

  it("keeps an unrelated cart 404 visible as an error", async () => {
    const cartApi = await vi.importActual<typeof import("../../api/cart")>("../../api/cart");
    vi.mocked(getCart).mockImplementation(cartApi.getCart);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ detail: "Menu item missing" }), { status: 404 },
    )));
    renderRoute("/cart");

    expect((await screen.findByRole("alert")).textContent).toBe("Menu item missing");
    expect(screen.queryByText("Your cart is empty.")).toBeNull();
  });

  it("adds the selected quantity, disables unavailable items, and opens the synced cart", async () => {
    vi.mocked(addCartItem).mockResolvedValue(cartWithQuantity(5));
    renderRoute("/restaurants/rest_001");
    await screen.findByRole("link", { name: "Cart (2)" });
    const burger = (await screen.findByText("Classic Burger")).closest("li")!;
    const veggie = screen.getByText("Veggie Burger").closest("li")!;
    expect(within(veggie).getByRole<HTMLButtonElement>("button", { name: "Add to Cart" }).disabled).toBe(true);

    fireEvent.change(within(burger).getByRole("spinbutton"), { target: { value: "3" } });
    fireEvent.click(within(burger).getByRole("button", { name: "Add to Cart" }));

    expect(await screen.findByText("Added 3 × Classic Burger to your cart.")).toBeTruthy();
    expect(addCartItem).toHaveBeenCalledWith("rest_001", { menu_item_id: "item_001", quantity: 3 }, expect.any(AbortSignal));
    fireEvent.click(screen.getByRole("link", { name: "Cart (5)" }));
    expect(await screen.findByRole("heading", { name: "Your cart" })).toBeTruthy();
    expect(await screen.findByText("$12.50 each · Subtotal $62.50")).toBeTruthy();
    expect(screen.getByText("$31.50")).toBeTruthy();
    expect(screen.getByText("$35.00")).toBeTruthy();
  });

  it("asks before clearing a different restaurant and keeps the cleared state if adding fails", async () => {
    vi.mocked(getCart).mockResolvedValue(cartWithQuantity(2, "rest_002"));
    vi.mocked(clearCart).mockResolvedValue(cartWithQuantity(0));
    vi.mocked(addCartItem).mockRejectedValue(new ApiError(409, "Item unavailable"));
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderRoute("/restaurants/rest_001");
    await screen.findByRole("link", { name: "Cart (2)" });
    const burger = (await screen.findByText("Classic Burger")).closest("li")!;
    const addButton = within(burger).getByRole("button", { name: "Add to Cart" });

    fireEvent.click(addButton);
    expect(confirm).toHaveBeenCalledOnce();
    expect(clearCart).not.toHaveBeenCalled();
    expect(addCartItem).not.toHaveBeenCalled();

    fireEvent.click(addButton);
    expect((await screen.findByRole("alert")).textContent).toBe("Item unavailable");
    await screen.findByRole("link", { name: "Cart (0)" });
    expect(clearCart).toHaveBeenCalledOnce();
    expect(addCartItem).toHaveBeenCalledOnce();
    expect(vi.mocked(clearCart).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(addCartItem).mock.invocationCallOrder[0]);
  });

  it("updates quantities and supports removing the last item", async () => {
    vi.mocked(updateCartItem).mockResolvedValue(cartWithQuantity(3));
    vi.mocked(removeCartItem).mockResolvedValue(cartWithQuantity(0));
    renderRoute("/cart");

    const quantity = await screen.findByRole("spinbutton", { name: "Quantity for Classic Burger" });
    fireEvent.change(quantity, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Update" }));
    await screen.findByRole("link", { name: "Cart (3)" });
    expect(updateCartItem).toHaveBeenCalledWith("item_001", { quantity: 3 }, expect.any(AbortSignal));

    fireEvent.click(screen.getByRole("button", { name: "Remove Classic Burger" }));
    expect(await screen.findByText("Your cart is empty.")).toBeTruthy();
    expect(removeCartItem).toHaveBeenCalledWith("item_001", expect.any(AbortSignal));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Proceed to Checkout" }).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Continue Shopping" }).getAttribute("href")).toBe("/restaurants");
  });

  it("shows cart loading and recovers a failed request without fetching an empty cart's menu", async () => {
    let rejectCart!: (error: Error) => void;
    vi.mocked(getCart)
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectCart = reject; }))
      .mockResolvedValueOnce(cartWithQuantity(0));
    renderRoute("/cart");
    expect(await screen.findByText("Loading cart…")).toBeTruthy();
    await waitFor(() => expect(getCart).toHaveBeenCalledOnce());
    rejectCart(new ApiError(500, "Unable to access cart data"));
    expect((await screen.findByRole("alert")).textContent).toBe("Unable to access cart data");
    fireEvent.click(screen.getByRole("button", { name: "Reload cart" }));
    expect(await screen.findByText("Your cart is empty.")).toBeTruthy();
    expect(fetchMenu).not.toHaveBeenCalled();
  });

  it("allows a nonempty cart to proceed and blocks checkout after clearing it", async () => {
    vi.mocked(clearCart).mockResolvedValue(cartWithQuantity(0));
    renderRoute("/cart");
    await screen.findByText("$12.50 each · Subtotal $25.00");
    fireEvent.click(await screen.findByRole("button", { name: "Proceed to Checkout" }));
    expect(await screen.findByRole("heading", { name: "Checkout" })).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Back to cart" }));
    fireEvent.click(await screen.findByRole("button", { name: "Clear cart" }));
    await screen.findByText("Your cart is empty.");
    expect(clearCart).toHaveBeenCalledOnce();

    cleanup();
    vi.mocked(getCart).mockResolvedValue(cartWithQuantity(0));
    renderRoute("/checkout");
    await waitFor(() => expect(window.location.pathname).toBe("/cart"));
  });

  it("marks unavailable lines, lets customers remove them, and keeps server totals", async () => {
    vi.mocked(getCart).mockResolvedValue({
      ...cartWithQuantity(2),
      items: [
        { menu_item_id: "item_001", quantity: 1 },
        { menu_item_id: "item_002", quantity: 1 },
        { menu_item_id: "item_003", quantity: 1 },
      ],
      unavailable_item_ids: ["item_001"],
      subtotal: "0.00",
      total: "0.00",
    });
    vi.mocked(removeCartItem).mockResolvedValue(cartWithQuantity(0));
    renderRoute("/checkout");

    expect(await screen.findByRole("heading", { name: "Your cart" })).toBeTruthy();
    const classic = (await screen.findByText("Classic Burger")).closest("li")!;
    const veggie = screen.getByText("Veggie Burger").closest("li")!;
    const missing = screen.getByText("Item item_003").closest("li")!;
    for (const line of [classic, veggie, missing]) {
      expect(within(line).getByText("Unavailable")).toBeTruthy();
      expect(within(line).getByRole<HTMLButtonElement>("button", { name: "Update" }).disabled).toBe(true);
      expect(within(line).queryByText(/each · Subtotal/)).toBeNull();
    }
    expect(screen.getAllByText("$0.00")).toHaveLength(2);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Proceed to Checkout" }).disabled).toBe(true);
    fireEvent.click(within(classic).getByRole("button", { name: "Remove Classic Burger" }));
    expect(removeCartItem).toHaveBeenCalledWith("item_001", expect.any(AbortSignal));
    expect(await screen.findByText("Your cart is empty.")).toBeTruthy();
  });

  it("blocks the cart route for a staff account", async () => {
    vi.mocked(getCurrentAccount).mockResolvedValue({ ...customer, role: "admin" });
    renderRoute("/cart");

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Cart/ })).toBeNull();
    expect(getCart).not.toHaveBeenCalled();
  });
});
