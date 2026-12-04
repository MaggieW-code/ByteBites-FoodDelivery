// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { Field } from "../Field";

afterEach(cleanup);

describe("Field", () => {
  it("labels the input", () => {
    render(<Field id="email" label="Email" type="email" />);

    expect(screen.getByLabelText("Email")).toHaveProperty("type", "email");
  });

  it("is valid and has no description without an error", () => {
    render(<Field id="email" label="Email" />);
    const input = screen.getByLabelText("Email");

    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBeNull();
  });

  it("marks the input invalid and links the error text to it", () => {
    render(<Field id="email" label="Email" error="An account with this email already exists." />);
    const input = screen.getByLabelText("Email");

    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("email-error");
    expect(document.getElementById("email-error")?.textContent)
      .toBe("An account with this email already exists.");
  });

  it("passes value and onChange through to the input", () => {
    const onChange = vi.fn();
    render(<Field id="name" label="Full name" value="Cara" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Cara M" } });

    expect(onChange).toHaveBeenCalledOnce();
  });
});
