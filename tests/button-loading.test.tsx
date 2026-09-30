// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";

afterEach(cleanup);

describe("stable button loading state", () => {
  it.each(["View", "Review", "Details", "Edit"])(
    "preserves the %s label footprint and accessible name while busy",
    (label) => {
      const onClick = vi.fn();
      const { rerender } = render(<Button onClick={onClick}>{label}</Button>);
      const button = screen.getByRole("button", { name: label });
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);

      rerender(
        <Button loading onClick={onClick}>
          {label}
        </Button>,
      );
      expect(screen.getByRole("button", { name: label })).toBe(button);
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(button).toHaveClass(
        "relative",
        "whitespace-nowrap",
        "cursor-pointer",
        "disabled:cursor-not-allowed",
      );
      expect(screen.getByText(label)).toHaveClass("opacity-0");
      expect(button.querySelector('[aria-hidden="true"]')).toHaveClass(
        "absolute",
        "inset-0",
      );
      expect(button.querySelector("svg")).toHaveClass(
        "motion-reduce:animate-none",
      );
      expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);

      rerender(<Button onClick={onClick}>{label}</Button>);
      expect(button).toBeEnabled();
      expect(button).not.toHaveAttribute("aria-busy", "true");
      expect(button.querySelector("svg")).toBeNull();
    },
  );

  it("preserves explicit disabled and busy states without loading", () => {
    render(
      <Button disabled aria-busy="true">
        View
      </Button>,
    );
    expect(screen.getByRole("button", { name: "View" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "View" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });
});
