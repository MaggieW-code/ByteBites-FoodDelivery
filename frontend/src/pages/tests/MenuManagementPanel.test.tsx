// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "../../api/client";
import { createMenuItem, fetchMenu, updateMenuItem } from "../../api/menus";
import { MenuManagementPanel } from "../RestaurantManagementPage/MenuManagementPanel";

vi.mock("../../api/menus", () => ({ fetchMenu: vi.fn(), createMenuItem: vi.fn(), updateMenuItem: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const burger = { id: "item_001", name: "Classic Burger", description: "Beef patty", price: "12.50", is_available: true };
const menu = { restaurant_id: "rest_001", currency: "CAD", items: [burger] };

async function openMenu() {
  render(<MenuManagementPanel ownedRestaurantIds={["rest_001"]} />);
  fireEvent.change(screen.getByLabelText("Restaurant"), { target: { value: "rest_001" } });
  return within(await screen.findByRole("list", { name: "Menu items" }));
}

it("adds an available item with trimmed values, then reloads the menu", async () => {
  vi.mocked(fetchMenu).mockResolvedValue(menu);
  vi.mocked(createMenuItem).mockResolvedValue({ ...burger, id: "item_002" });
  await openMenu();
  const form = within(screen.getByRole("form", { name: "Add menu item" }));
  expect(form.getByLabelText<HTMLInputElement>("Item name").required).toBe(true);

  fireEvent.change(form.getByLabelText("Item name"), { target: { value: " Fries " } });
  fireEvent.change(form.getByLabelText("Category"), { target: { value: "Sides" } });
  fireEvent.change(form.getByLabelText("Price"), { target: { value: "4.50" } });
  fireEvent.submit(form.getByRole("button", { name: "Add item" }).closest("form")!);
  await waitFor(() => expect(createMenuItem).toHaveBeenCalledWith("rest_001", {
    name: "Fries", category: "Sides", price: "4.50", description: "", is_available: true,
  }));
  await waitFor(() => expect(fetchMenu).toHaveBeenCalledTimes(2));
});

it("toggles availability and sends only the edited fields", async () => {
  vi.mocked(fetchMenu).mockResolvedValue(menu);
  vi.mocked(updateMenuItem).mockResolvedValue(burger);
  const items = await openMenu();
  expect(items.getByText("$12.50 · Available")).toBeTruthy();

  fireEvent.click(items.getByRole("button", { name: "Mark unavailable" }));
  await waitFor(() => expect(updateMenuItem).toHaveBeenCalledWith("rest_001", "item_001", { is_available: false }));

  const reloaded = within(await screen.findByRole("list", { name: "Menu items" }));
  fireEvent.click(reloaded.getByRole("button", { name: "Edit Classic Burger" }));
  const edit = within(screen.getByRole("form", { name: "Edit Classic Burger" }));
  fireEvent.change(edit.getByLabelText("Price"), { target: { value: "13.00" } });
  fireEvent.submit(edit.getByRole("button", { name: "Save" }).closest("form")!);
  await waitFor(() => expect(updateMenuItem).toHaveBeenLastCalledWith("rest_001", "item_001", { name: "Classic Burger", price: "13.00" }));
});

it("shows the backend's reason when a save is rejected", async () => {
  vi.mocked(fetchMenu).mockResolvedValue(menu);
  vi.mocked(updateMenuItem).mockRejectedValue(new ApiError(403, "Requires role: restaurant_owner"));
  const items = await openMenu();
  fireEvent.click(items.getByRole("button", { name: "Mark unavailable" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Requires role: restaurant_owner");
  expect(fetchMenu).toHaveBeenCalledTimes(1);
});
