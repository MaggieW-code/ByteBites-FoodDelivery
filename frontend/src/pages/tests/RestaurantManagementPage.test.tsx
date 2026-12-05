// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { createRestaurant, updateRestaurant } from "../../api/restaurants";
import { RestaurantManagementPage } from "../RestaurantManagementPage/RestaurantManagementPage";

vi.mock("../../api/staffFulfillment", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/staffFulfillment")>()),
  fetchStaffOrders: vi.fn().mockResolvedValue([]),
  fetchStaffDeliveries: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../api/restaurants", () => ({ createRestaurant: vi.fn(), updateRestaurant: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("adds a newly created restaurant to the owner's update form", async () => {
  const created = { id: "rest_003", name: "Taco Bar", cuisine: "Mexican", address: "1 Main St", rating: 0, is_active: true };
  vi.mocked(createRestaurant).mockResolvedValue(created);
  vi.mocked(updateRestaurant).mockResolvedValue({ ...created, address: "2 Main St" });
  render(
    <MemoryRouter initialEntries={["/manage/restaurants"]}>
      <Routes>
        <Route element={<Outlet context={{ owned_restaurant_ids: ["rest_001"] }} />}>
          <Route path="/manage/restaurants" element={<RestaurantManagementPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

  const create = within(screen.getByRole("region", { name: "Create restaurant" }));
  const update = within(screen.getByRole("region", { name: "Update restaurant" }));
  const restaurant = update.getByLabelText("Your restaurant");
  expect(within(restaurant).getByRole("option", { name: "rest_001" })).toBeTruthy();
  expect(within(restaurant).queryByRole("option", { name: "rest_003" })).toBeNull();

  fireEvent.change(create.getByLabelText("Restaurant name"), { target: { value: "Taco Bar" } });
  fireEvent.change(create.getByLabelText("Cuisine"), { target: { value: "Mexican" } });
  fireEvent.change(create.getByLabelText("Address"), { target: { value: "1 Main St" } });
  fireEvent.click(create.getByRole("button", { name: "Create restaurant" }));
  expect(await within(restaurant).findByRole("option", { name: "rest_003" })).toBeTruthy();

  fireEvent.change(restaurant, { target: { value: "rest_003" } });
  fireEvent.change(update.getByLabelText("New address"), { target: { value: "2 Main St" } });
  fireEvent.click(update.getByRole("button", { name: "Save changes" }));
  expect(await update.findByRole("status")).toBeTruthy();
  expect(updateRestaurant).toHaveBeenCalledWith("rest_003", { address: "2 Main St" });
});
