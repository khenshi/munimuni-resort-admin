// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ActionButton, ActionPill } from "@/components/ui";
afterEach(cleanup);

it("keeps Edit and an icon-only lifecycle action together, without More", () => {
  const activate = vi.fn();
  render(
    <ActionPill name="Amenity">
      <ActionButton action="edit" />
      <ActionButton action="activate" onClick={activate} />
    </ActionPill>,
  );
  expect(
    screen.queryByRole("button", { name: /More/ }),
  ).not.toBeInTheDocument();
  const button = screen.getByRole("button", { name: "Activate" });
  expect(button.textContent).toBe("");
  expect(button.querySelector("svg")).toHaveClass("text-success");
  fireEvent.click(button);
  expect(activate).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("group")).toHaveClass("rounded-full", "bg-surface");
});
it("skips disabled secondary actions during keyboard navigation and preserves loading guards", () => {
  const stock = vi.fn();
  render(
    <ActionPill name="Profile">
      <ActionButton action="details" />
      <ActionButton action="edit" />
      <ActionButton action="stock" loading onClick={stock} />
      <ActionButton action="deactivate" />
      <ActionButton action="delete" />
    </ActionPill>,
  );
  const trigger = screen.getByRole("button", { name: /More/ });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(screen.getByRole("menuitem", { name: "Deactivate" })).toHaveFocus();
  expect(screen.getByRole("menuitem", { name: "Set stock" })).toBeDisabled();
  fireEvent.click(screen.getByRole("menuitem", { name: "Set stock" }));
  expect(stock).not.toHaveBeenCalled();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "End" });
  expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Home" });
  expect(screen.getByRole("menuitem", { name: "Deactivate" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Tab" });
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});
it("renders a circular single Review control and no empty controls", () => {
  const { rerender } = render(
    <ActionPill>
      <ActionButton action="review" />
    </ActionPill>,
  );
  expect(screen.getByRole("button", { name: "Review" })).toHaveClass(
    "rounded-full",
    "h-9",
    "w-9",
  );
  rerender(<ActionPill>{false}</ActionPill>);
  expect(screen.queryByRole("group")).not.toBeInTheDocument();
});

it("shows a third lifecycle icon inline with an accessible label and tooltip", () => {
  const deactivate = vi.fn();
  render(
    <ActionPill name="Category">
      <ActionButton action="details" />
      <ActionButton action="edit" />
      <ActionButton action="deactivate" onClick={deactivate} />
    </ActionPill>,
  );
  expect(
    screen.queryByRole("button", { name: /More/ }),
  ).not.toBeInTheDocument();
  const button = screen.getByRole("button", { name: "Deactivate" });
  expect(button.textContent).toBe("");
  expect(button.querySelector("svg")).toHaveClass("text-destructive");
  fireEvent.focus(button);
  expect(screen.getByRole("tooltip")).toHaveTextContent("Deactivate");
  fireEvent.click(screen.getByRole("button", { name: "Deactivate" }));
  expect(deactivate).toHaveBeenCalledTimes(1);
});

it("uses the count after permission filtering and removes the menu when only three remain", () => {
  const { rerender } = render(
    <ActionPill>
      <ActionButton action="details" />
      <ActionButton action="edit" />
      <ActionButton action="stock" />
      <ActionButton action="activate" />
    </ActionPill>,
  );
  expect(screen.getByRole("button", { name: /More/ })).toBeInTheDocument();
  rerender(
    <ActionPill>
      <ActionButton action="details" />
      <ActionButton action="edit" />
      {false}
      <ActionButton action="activate" />
    </ActionPill>,
  );
  expect(
    screen.queryByRole("button", { name: /More/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Activate" })).toBeInTheDocument();
});
