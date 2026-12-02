// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ReportsPage } from "../ReportsPage";
import { fetchReports } from "../../api/reports";
import type { OrderReports } from "../../types/report";

vi.mock("../../api/reports", () => ({ fetchReports: vi.fn() }));
const mockFetchReports = vi.mocked(fetchReports);

const emptyReports: OrderReports = {
  revenue_by_restaurant: [],
  most_ordered_items: [],
  order_counts_by_status: { placed: 0, preparing: 0, ready: 0, out_for_delivery: 0, delivered: 0, cancelled: 0 },
};

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("shows empty revenue and items with zero counts", async () => {
  mockFetchReports.mockResolvedValue(emptyReports);
  render(<ReportsPage />);

  expect(screen.getByRole("status").textContent).toMatch(/Loading/);
  expect(await screen.findByText("No delivered orders yet.")).toBeTruthy();
  expect(screen.getByText("No items ordered yet.")).toBeTruthy();
  expect(screen.getByRole("row", { name: "Delivered 0" })).toBeTruthy();
});

it("renders the delivered total and ranked item quantity", async () => {
  mockFetchReports.mockResolvedValue({
    revenue_by_restaurant: [{ restaurant_id: "rest_001", revenue: "25.00" }],
    most_ordered_items: [{ restaurant_id: "rest_001", item_id: "item_001", name: "Burger", quantity: 2 }],
    order_counts_by_status: { ...emptyReports.order_counts_by_status, delivered: 1 },
  });
  render(<ReportsPage />);

  expect(await screen.findByRole("row", { name: "rest_001 25.00" })).toBeTruthy();
  expect(screen.getByRole("row", { name: "Burger rest_001 2" })).toBeTruthy();
  expect(screen.getByRole("row", { name: "Delivered 1" })).toBeTruthy();
});
