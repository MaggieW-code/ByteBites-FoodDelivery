// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { Button } from "../Button";

afterEach(cleanup);

describe("Button", () => {
  it("is type=button by default so it never submits a form by accident", () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    render(<form onSubmit={onSubmit}><Button>Cancel</Button></form>);

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByRole("button")).toHaveProperty("type", "button");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the form when type=submit", () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    render(<form onSubmit={onSubmit}><Button type="submit">Save</Button></form>);

    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("passes clicks and disabled through", () => {
    const onClick = vi.fn();
    render(<Button variant="danger" disabled onClick={onClick}>Deactivate</Button>);

    fireEvent.click(screen.getByRole("button", { name: "Deactivate" }));

    expect(screen.getByRole("button")).toHaveProperty("disabled", true);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps a className passed by the page", () => {
    render(<Button className="wide">Sign in</Button>);

    expect(screen.getByRole("button").className).toContain("wide");
  });
});
