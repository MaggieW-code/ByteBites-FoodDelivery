// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { fetchStaffDeliveries, fetchStaffOrders } from "../../api/staffFulfillment";
import { StaffFulfillmentPanel } from "../RestaurantManagementPage/StaffFulfillmentPanel";

vi.mock("../../api/staffFulfillment", () => ({ fetchStaffOrders: vi.fn(), fetchStaffDeliveries: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("shows owner deliveries and filters orders by status", async () => {
  vi.mocked(fetchStaffOrders).mockResolvedValue([{ order_id: "order_001", restaurant_id: "rest_001", status: "ready" }]);
  vi.mocked(fetchStaffDeliveries).mockResolvedValue([{ delivery_id: "deliv001", order_id: "order_001", driver_id: null, status: "awaiting_driver" }]);
  render(<StaffFulfillmentPanel />);
  expect(await screen.findByRole("row", { name: "order_001 rest_001 ready" })).toBeTruthy();
  expect(screen.getByRole("row", { name: "deliv001 order_001 Unassigned awaiting driver" })).toBeTruthy();
  vi.mocked(fetchStaffOrders).mockResolvedValue([]);
  fireEvent.change(screen.getByLabelText("Order status"), { target: { value: "cancelled" } });
  expect(await screen.findByText("No orders match this status.")).toBeTruthy();
  expect(fetchStaffOrders).toHaveBeenLastCalledWith("cancelled", expect.any(AbortSignal));
});
