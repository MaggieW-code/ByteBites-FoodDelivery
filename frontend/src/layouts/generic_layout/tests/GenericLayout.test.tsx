// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within, act } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { GenericLayout } from "../GenericLayout";
import { getCurrentAccount } from "../../../api/accounts";
import { clearAccessToken, saveAccessToken, SESSION_EXPIRED_EVENT } from "../../../api/client";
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

const renderLayout = (path = "/restaurants") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <GenericLayout><p>Page content</p></GenericLayout>
    </MemoryRouter>,
  );

beforeEach(() => {
  mockGetCurrentAccount.mockReset();
  clearAccessToken();
});
afterEach(cleanup);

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
