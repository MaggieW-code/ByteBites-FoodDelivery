// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { CartProvider } from "../../../hooks/useCart";
import { RestaurantPage } from "../RestaurantPage";
import { fetchRestaurantById } from "../../../api/restaurants";
import { fetchMenu } from "../../../api/menus";
import type { Restaurant } from "../../../types/restaurant";
import type { Menu } from "../../../types/menu";

vi.mock("../../../api/restaurants", () => ({ fetchRestaurantById: vi.fn() }));
vi.mock("../../../api/menus", () => ({ fetchMenu: vi.fn() }));
const mockFetchRestaurant = vi.mocked(fetchRestaurantById);
const mockFetchMenu = vi.mocked(fetchMenu);

const burgerCraft: Restaurant = {
  id: "rest_001", name: "Burger Craft", cuisine: "American", rating: 4.5,
  address: "123 Main Street, Kelowna, BC", is_active: true,
};
const menu: Menu = {
  restaurant_id: "rest_001",
  currency: "CAD",
  items: [
    { id: "item_001", name: "Classic Burger", description: "Grilled beef patty", price: "12.50", is_available: true },
    { id: "item_002", name: "Veggie Burger", description: "Black bean patty", price: "11.00", is_available: false },
  ],
};

const renderPage = (restaurantId = "rest_001") =>
  render(
    <MemoryRouter initialEntries={[`/restaurants/${restaurantId}`]}>
      <CartProvider token={null}>
        <Routes>
          <Route path="/restaurants/:restaurantId" element={<RestaurantPage />} />
        </Routes>
      </CartProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  mockFetchRestaurant.mockReset();
  mockFetchMenu.mockReset();
});
afterEach(cleanup);

describe("Restaurant page", () => {
  it("loads the restaurant from the URL and shows its details", async () => {
    mockFetchRestaurant.mockResolvedValue(burgerCraft);
    mockFetchMenu.mockResolvedValue(menu);
    renderPage();

    expect(screen.getByRole("status").textContent).toBe("Loading restaurant…");
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Burger Craft");
    expect(mockFetchRestaurant).toHaveBeenCalledWith("rest_001");
    expect(screen.getByText("American")).toBeTruthy();
    expect(screen.getByText("123 Main Street, Kelowna, BC")).toBeTruthy();
    expect(screen.getByText("Open")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Discover" }).getAttribute("href")).toBe("/restaurants");
  });

  it("shows Closed for an inactive restaurant", async () => {
    mockFetchRestaurant.mockResolvedValue({ ...burgerCraft, is_active: false });
    mockFetchMenu.mockResolvedValue(menu);
    renderPage();

    expect(await screen.findByText("Closed")).toBeTruthy();
  });

  it("shows the backend's message when the restaurant can't load", async () => {
    mockFetchRestaurant.mockRejectedValue(new Error("This restaurant is no longer available. Return to the restaurant list."));
    renderPage("missing");

    expect((await screen.findByRole("alert")).textContent).toContain("no longer available");
    expect(mockFetchMenu).not.toHaveBeenCalled();
  });
});

describe("Restaurant menu", () => {
  beforeEach(() => {
    mockFetchRestaurant.mockResolvedValue(burgerCraft);
  });

  it("lists each item with its price in the menu's currency", async () => {
    mockFetchMenu.mockResolvedValue(menu);
    renderPage();

    const classic = (await screen.findByText("Classic Burger")).closest("li")!;
    expect(within(classic).getByText("$12.50")).toBeTruthy();
    expect(within(classic).getByText("Grilled beef patty")).toBeTruthy();
    expect(screen.getByText("Prices in CAD")).toBeTruthy();
  });

  it("marks unavailable items as sold out", async () => {
    mockFetchMenu.mockResolvedValue(menu);
    renderPage();

    const veggie = (await screen.findByText("Veggie Burger")).closest("li")!;
    expect(within(veggie).getByText("Sold out")).toBeTruthy();
    const classic = screen.getByText("Classic Burger").closest("li")!;
    expect(within(classic).queryByText("Sold out")).toBeNull();
  });

  it("says when there is no menu yet", async () => {
    mockFetchMenu.mockResolvedValue({ ...menu, items: [] });
    renderPage();

    expect(await screen.findByText("This restaurant hasn't added a menu yet.")).toBeTruthy();
  });

  it("offers Try again when the menu fails, and loads it on retry", async () => {
    mockFetchMenu.mockRejectedValueOnce(new Error("Unable to load the menu. Please try again.")).mockResolvedValueOnce(menu);
    renderPage();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Unable to load the menu.");
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Classic Burger")).toBeTruthy();
    expect(mockFetchMenu).toHaveBeenCalledTimes(2);
  });
});
