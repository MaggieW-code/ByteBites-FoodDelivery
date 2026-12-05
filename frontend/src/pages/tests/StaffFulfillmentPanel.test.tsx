// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "../../api/client";
import {
  assignDriver, cancelOrder, completeDelivery, createDelivery, fetchStaffDeliveries, fetchStaffOrders, startDelivery,
  updateOrderStatus,
} from "../../api/staffFulfillment";
import { StaffFulfillmentPanel } from "../RestaurantManagementPage/StaffFulfillmentPanel";

vi.mock("../../api/staffFulfillment", () => ({
  fetchStaffOrders: vi.fn(), fetchStaffDeliveries: vi.fn(), updateOrderStatus: vi.fn(), cancelOrder: vi.fn(),
  createDelivery: vi.fn(), assignDriver: vi.fn(), startDelivery: vi.fn(), completeDelivery: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("shows owner deliveries and filters orders by status", async () => {
  vi.mocked(fetchStaffOrders).mockResolvedValue([{ order_id: "order_001", restaurant_id: "rest_001", status: "ready" }]);
  vi.mocked(fetchStaffDeliveries).mockResolvedValue([{ delivery_id: "deliv001", order_id: "order_001", driver_id: null, status: "awaiting_driver" }]);
  render(<StaffFulfillmentPanel />);
  expect(await screen.findByRole("row", { name: "order_001 rest_001 Ready" })).toBeTruthy();
  expect(screen.getByRole("row", { name: /^deliv001 order_001 Unassigned Awaiting driver/ })).toBeTruthy();
  vi.mocked(fetchStaffOrders).mockResolvedValue([]);
  fireEvent.change(screen.getByLabelText("Order status"), { target: { value: "cancelled" } });
  expect(await screen.findByText("No orders match this status.")).toBeTruthy();
  expect(fetchStaffOrders).toHaveBeenLastCalledWith("cancelled", expect.any(AbortSignal));

  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => expect(fetchStaffDeliveries).toHaveBeenCalledTimes(3));
  expect(fetchStaffOrders).toHaveBeenCalledTimes(3);
  expect(fetchStaffOrders).toHaveBeenLastCalledWith("cancelled", expect.any(AbortSignal));
});

it("moves an order through the kitchen and delivery steps, refreshing after each", async () => {
  vi.mocked(fetchStaffOrders).mockResolvedValue([
    { order_id: "order_placed", restaurant_id: "rest_001", status: "placed" },
    { order_id: "order_preparing", restaurant_id: "rest_001", status: "preparing" },
    { order_id: "order_ready", restaurant_id: "rest_001", status: "ready" },
  ]);
  vi.mocked(fetchStaffDeliveries).mockResolvedValue([
    { delivery_id: "deliv_wait", order_id: "order_a", driver_id: null, status: "awaiting_driver" },
    { delivery_id: "deliv_assigned", order_id: "order_b", driver_id: "driver_7", status: "driver_assigned" },
    { delivery_id: "deliv_out", order_id: "order_c", driver_id: "driver_8", status: "out_for_delivery" },
    { delivery_id: "deliv_done", order_id: "order_d", driver_id: "driver_9", status: "delivered" },
  ]);
  for (const action of [updateOrderStatus, cancelOrder, createDelivery, assignDriver, startDelivery, completeDelivery]) {
    vi.mocked(action).mockResolvedValue({} as never);
  }
  render(<StaffFulfillmentPanel />);
  const row = async (name: string) => within(await screen.findByRole("row", { name: new RegExp(`^${name} `) }));
  async function clickAndRefresh(rowName: string, button: string, action: unknown, ...args: unknown[]) {
    const loadsBefore = vi.mocked(fetchStaffOrders).mock.calls.length;
    fireEvent.click((await row(rowName)).getByRole("button", { name: button }));
    await waitFor(() => expect(action).toHaveBeenCalledWith(...args));
    await waitFor(() => expect(fetchStaffOrders).toHaveBeenCalledTimes(loadsBefore + 1));
    await row(rowName);
  }

  await clickAndRefresh("order_placed", "Start preparing", updateOrderStatus, "order_placed", "preparing");
  await clickAndRefresh("order_preparing", "Mark ready", updateOrderStatus, "order_preparing", "ready");
  await clickAndRefresh("order_placed", "Cancel", cancelOrder, "order_placed");
  await clickAndRefresh("order_ready", "Create delivery", createDelivery, "order_ready");

  const waiting = await row("deliv_wait");
  expect(waiting.getByRole<HTMLButtonElement>("button", { name: "Assign driver" }).disabled).toBe(true);
  fireEvent.change(waiting.getByLabelText("Driver ID for deliv_wait"), { target: { value: " driver_1 " } });
  fireEvent.click(waiting.getByRole("button", { name: "Assign driver" }));
  await waitFor(() => expect(assignDriver).toHaveBeenCalledWith("deliv_wait", "driver_1"));
  await waitFor(() => expect(fetchStaffOrders).toHaveBeenCalledTimes(6));
  await clickAndRefresh("deliv_assigned", "Start delivery", startDelivery, "deliv_assigned");
  await clickAndRefresh("deliv_out", "Mark delivered", completeDelivery, "deliv_out");
  expect((await row("deliv_done")).queryByRole("button")).toBeNull();
});

it("hides Create delivery once an order has one, and shows the backend's reason when an action fails", async () => {
  vi.mocked(fetchStaffOrders).mockResolvedValue([
    { order_id: "order_ready", restaurant_id: "rest_001", status: "ready" },
    { order_id: "order_placed", restaurant_id: "rest_001", status: "placed" },
  ]);
  vi.mocked(fetchStaffDeliveries).mockResolvedValue([
    { delivery_id: "deliv001", order_id: "order_ready", driver_id: null, status: "awaiting_driver" },
  ]);
  vi.mocked(updateOrderStatus).mockRejectedValue(new ApiError(409, "Order status changed while updating; reload and retry"));
  render(<StaffFulfillmentPanel />);

  const ready = within(await screen.findByRole("row", { name: /^order_ready / }));
  expect(ready.queryByRole("button", { name: "Create delivery" })).toBeNull();
  fireEvent.click(within(screen.getByRole("row", { name: /^order_placed / })).getByRole("button", { name: "Start preparing" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Order status changed while updating; reload and retry");
  expect(fetchStaffOrders).toHaveBeenCalledTimes(1);
});
