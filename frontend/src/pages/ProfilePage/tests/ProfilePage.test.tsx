// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ProfilePage } from "../ProfilePage";
import * as accounts from "../../../api/accounts";
import { ApiError } from "../../../api/client";
import type { CustomerAccount } from "../../../types/account";

vi.mock("../../../api/accounts", () => ({
  getMyProfile: vi.fn(),
  updateMyProfile: vi.fn(),
  addMyAddress: vi.fn(),
  updateMyAddress: vi.fn(),
  removeMyAddress: vi.fn(),
  deactivateMyAccount: vi.fn(),
}));
const api = vi.mocked(accounts);

const HOME = { id: "addr_001", label: "Home", address: "1 Main St" };
const cara: CustomerAccount = {
  id: "cust_001", full_name: "Cara", email: "cara@example.com", phone: "+12505550100",
  is_active: true, role: "customer", delivery_addresses: [HOME],
};

const renderProfile = () =>
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/account" element={<p>Sign-in page</p>} />
      </Routes>
    </MemoryRouter>,
  );

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const openDetailsEditor = async () => fireEvent.click(await screen.findByRole("button", { name: "Edit profile" }));

describe("Profile page", () => {
  beforeEach(() => {
    Object.values(api).forEach((mock) => mock.mockReset());
    api.getMyProfile.mockResolvedValue(cara);
  });
  afterEach(cleanup);

  it("shows the customer's details and addresses", async () => {
    renderProfile();

    expect(screen.getByRole("status").textContent).toBe("Loading your profile…");
    expect(await screen.findByText("cara@example.com")).toBeTruthy();
    expect(screen.getByText("Customer")).toBeTruthy();
    expect(screen.getByText("Home")).toBeTruthy();
    expect(screen.getByText("1 Main St")).toBeTruthy();
  });

  it("saves only the fields that changed, then shows the saved details", async () => {
    api.updateMyProfile.mockResolvedValue({ ...cara, phone: "+12505550199" });
    renderProfile();
    await openDetailsEditor();

    expect((screen.getByRole("button", { name: "Save details" }) as HTMLButtonElement).disabled).toBe(true);
    type("Phone", "250-555-0199");
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));

    expect((await screen.findByRole("status")).textContent).toBe("Saved.");
    expect(api.updateMyProfile).toHaveBeenCalledWith({ phone: "250-555-0199" });
    expect(screen.getByText("+12505550199")).toBeTruthy();
    expect(screen.queryByLabelText("Phone")).toBeNull();
  });

  it("cancel closes the editor without saving", async () => {
    renderProfile();
    await openDetailsEditor();

    type("Full name", "Someone Else");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByText("Cara")).toBeTruthy();
    expect(api.updateMyProfile).not.toHaveBeenCalled();
  });

  it("an email used by someone else shows a message", async () => {
    api.updateMyProfile.mockRejectedValue(new ApiError(409, "Email already registered"));
    renderProfile();
    await openDetailsEditor();

    type("Email", "omar@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Save details" }));

    expect((await screen.findByRole("alert")).textContent).toBe("That email is already used by another account.");
  });

  it("adds, edits, and removes addresses", async () => {
    const WORK = { id: "addr_002", label: "Work", address: "2 Office Rd" };
    api.addMyAddress.mockResolvedValue(WORK);
    api.updateMyAddress.mockResolvedValue({ ...HOME, address: "9 New Ave" });
    api.removeMyAddress.mockResolvedValue(undefined);
    renderProfile();
    await screen.findByText("Home");

    fireEvent.click(screen.getByRole("button", { name: "Add an address" }));
    const addForm = screen.getByRole("form", { name: "New address" });
    expect((within(addForm).getByLabelText("Label") as HTMLInputElement).value).toBe("Home");
    fireEvent.change(within(addForm).getByLabelText("Street"), { target: { value: "2 Office Rd" } });
    fireEvent.change(within(addForm).getByLabelText("City"), { target: { value: "Kelowna" } });
    fireEvent.change(within(addForm).getByLabelText("Postal code"), { target: { value: "v1y 1a1" } });
    fireEvent.change(within(addForm).getByLabelText("Label"), { target: { value: "Work" } });
    fireEvent.click(within(addForm).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Work")).toBeTruthy();
    expect(api.addMyAddress).toHaveBeenCalledWith({ label: "Work", address: "2 Office Rd, Kelowna, V1Y 1A1" });
    expect(screen.queryByRole("form", { name: "New address" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Edit Home" }));
    const editForm = screen.getByRole("form", { name: "Edit Home" });
    fireEvent.change(within(editForm).getByLabelText("Address"), { target: { value: "9 New Ave" } });
    fireEvent.click(within(editForm).getByRole("button", { name: "Save address" }));
    expect(await screen.findByText("9 New Ave")).toBeTruthy();
    expect(api.updateMyAddress).toHaveBeenCalledWith("addr_001", { label: "Home", address: "9 New Ave" });

    fireEvent.click(screen.getByRole("button", { name: "Remove Work" }));
    await vi.waitFor(() => expect(screen.queryByText("Work")).toBeNull());
    expect(api.removeMyAddress).toHaveBeenCalledWith("addr_002");
  });

  it("asks for street and city before sending a new address", async () => {
    renderProfile();
    fireEvent.click(await screen.findByRole("button", { name: "Add an address" }));
    const addForm = screen.getByRole("form", { name: "New address" });

    fireEvent.click(within(addForm).getByRole("button", { name: "Save" }));

    expect(within(addForm).getByText("Enter a street address.")).toBeTruthy();
    expect(within(addForm).getByText("Enter a city.")).toBeTruthy();
    expect(within(addForm).getByLabelText("Street").getAttribute("aria-invalid")).toBe("true");
    expect(api.addMyAddress).not.toHaveBeenCalled();
  });

  it("says when there are no addresses yet", async () => {
    api.getMyProfile.mockResolvedValue({ ...cara, delivery_addresses: [] });
    renderProfile();

    expect(await screen.findByText("No delivery addresses yet.")).toBeTruthy();
  });

  it("deactivating after confirming goes to sign-in", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    api.deactivateMyAccount.mockResolvedValue(undefined);
    renderProfile();

    fireEvent.click(await screen.findByRole("button", { name: "Deactivate my account" }));

    expect(await screen.findByText("Sign-in page")).toBeTruthy();
  });

  it("cancelling the confirm does nothing", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderProfile();

    fireEvent.click(await screen.findByRole("button", { name: "Deactivate my account" }));

    expect(api.deactivateMyAccount).not.toHaveBeenCalled();
  });

  it("an owner sees that profiles are for customers", async () => {
    api.getMyProfile.mockRejectedValue(new ApiError(403, "Customers only"));
    renderProfile();

    expect((await screen.findByRole("alert")).textContent).toBe("Profiles are for customer accounts.");
  });
});
