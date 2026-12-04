// @vitest-environment jsdom
// F35: the empty-state message shows only after loading finishes without an error.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitForElementToBeRemoved, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { DiscoverPage } from "../DiscoverPage";
import { fetchRestaurants } from "../../../api/restaurants";
import type { Restaurant } from "../../../types/restaurant";

vi.mock("../../../api/restaurants", () => ({ fetchRestaurants: vi.fn() }));
const mockFetch = vi.mocked(fetchRestaurants);

const sushiPlace: Restaurant = {
  id: "r1", name: "Sushi Place", cuisine: "Japanese", rating: 4.5, address: "1 Main St", is_active: true,
};
const burgerBarn: Restaurant = {
  id: "r2", name: "Burger Barn", cuisine: "American", rating: 4.1, address: "2 Main St", is_active: true,
};
const closedCafe: Restaurant = {
  id: "r3", name: "Closed Cafe", cuisine: "Cafe", rating: 3.9, address: "3 Main St", is_active: false,
};

// Router needed for <Link>
const renderDiscover = () =>
  render(
    <MemoryRouter>
      <DiscoverPage />
    </MemoryRouter>,
  );

const EMPTY = "No restaurants available.";
const NO_CUISINE_MATCH = "No restaurants match this cuisine.";

beforeEach(() => {
  mockFetch.mockReset();
});
afterEach(cleanup);

describe("Discover empty state", () => {
  it("shows no empty message while loading", () => {
    mockFetch.mockReturnValue(new Promise(() => {}));
    renderDiscover();
    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.queryByText(EMPTY)).toBeNull();
  });

  it("shows only the error when loading fails", async () => {
    mockFetch.mockRejectedValue(new Error("network"));
    renderDiscover();
    await screen.findByRole("alert");
    expect(screen.queryByText(EMPTY)).toBeNull();
  });

  it("shows the empty message when there are no restaurants", async () => {
    mockFetch.mockResolvedValue([]);
    renderDiscover();
    await waitForElementToBeRemoved(() => screen.queryByRole("status"));
    expect(screen.getByText(EMPTY)).toBeTruthy();
  });

  it("shows the no-match message when a cuisine filter matches nothing", async () => {
    mockFetch.mockResolvedValueOnce([sushiPlace]).mockResolvedValueOnce([]);
    renderDiscover();
    await screen.findByText("Sushi Place");

    fireEvent.click(screen.getByRole("button", { name: "Japanese" }));

    expect(await screen.findByText(NO_CUISINE_MATCH)).toBeTruthy();
    expect(mockFetch).toHaveBeenLastCalledWith("Japanese");
  });

  it("shows no empty message when restaurants load", async () => {
    mockFetch.mockResolvedValue([sushiPlace]);
    renderDiscover();
    await screen.findByText("Sushi Place");
    expect(screen.queryByText(EMPTY)).toBeNull();
  });
});

describe("Discover cuisine chips", () => {
  it("offers All plus each cuisine, sorted, with All selected", async () => {
    mockFetch.mockResolvedValue([sushiPlace, burgerBarn]);
    renderDiscover();
    await screen.findByText("Sushi Place");

    const chips = within(screen.getByRole("group", { name: "Filter by cuisine" })).getAllByRole("button");

    expect(chips.map((chip) => chip.textContent)).toEqual(["All", "American", "Japanese"]);
    expect(chips[0].getAttribute("aria-pressed")).toBe("true");
  });

  it("marks the picked chip and keeps every option while filtered", async () => {
    mockFetch.mockResolvedValueOnce([sushiPlace, burgerBarn]).mockResolvedValueOnce([sushiPlace]);
    renderDiscover();
    await screen.findByText("Burger Barn");

    fireEvent.click(screen.getByRole("button", { name: "Japanese" }));
    await screen.findByText("Sushi Place");

    expect(screen.queryByText("Burger Barn")).toBeNull();
    expect(screen.getByRole("button", { name: "Japanese" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "American" })).toBeTruthy();
  });

  it("goes back to every restaurant when All is picked", async () => {
    mockFetch.mockResolvedValue([sushiPlace]);
    renderDiscover();
    await screen.findByText("Sushi Place");

    fireEvent.click(screen.getByRole("button", { name: "Japanese" }));
    fireEvent.click(screen.getByRole("button", { name: "All" }));

    await screen.findByText("Sushi Place");
    expect(mockFetch).toHaveBeenLastCalledWith("");
  });
});

describe("Discover restaurant cards", () => {
  it("links each card to its restaurant and reads the rating out of 5", async () => {
    mockFetch.mockResolvedValue([sushiPlace]);
    renderDiscover();

    const link = await screen.findByRole("link", { name: /Sushi Place/ });

    expect(link.getAttribute("href")).toBe("/restaurants/r1");
    expect(link.textContent).toContain("Rated 4.5 out of 5");
  });

  it("shows Closed instead of View menu for an inactive restaurant", async () => {
    mockFetch.mockResolvedValue([closedCafe]);
    renderDiscover();
    await screen.findByText("Closed Cafe");

    expect(screen.getByText("Closed")).toBeTruthy();
    expect(screen.queryByText("View menu →")).toBeNull();
  });

  it("filters cards by the search box", async () => {
    mockFetch.mockResolvedValue([sushiPlace, burgerBarn]);
    renderDiscover();
    await screen.findByText("Burger Barn");

    fireEvent.change(screen.getByLabelText("Search restaurants"), { target: { value: "sushi" } });

    await waitForElementToBeRemoved(() => screen.queryByText("Burger Barn"));
    expect(screen.getByText("Sushi Place")).toBeTruthy();
  });

  it("counts the loaded restaurants", async () => {
    mockFetch.mockResolvedValue([sushiPlace, burgerBarn]);
    renderDiscover();

    expect(await screen.findByText("2 restaurants to choose from")).toBeTruthy();
  });
});
