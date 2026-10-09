// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ActionButton } from "@/components/ui/action-button";

afterEach(cleanup);
it("keeps icon actions named, discoverable by keyboard and callable", () => {
  const edit = vi.fn();
  render(
    <ActionButton action="edit" onClick={edit}>
      Edit
    </ActionButton>,
  );
  const button = screen.getByRole("button", { name: "Edit" });
  expect(button).toHaveClass("bg-surface", "rounded-full", "h-9", "w-9");
  expect(button.querySelector("svg")).toHaveClass("text-foreground");
  expect(button.textContent).toBe("");
  fireEvent.focus(button);
  expect(screen.getByRole("tooltip")).toHaveTextContent("Edit");
  expect(button).toHaveAttribute(
    "aria-describedby",
    screen.getByRole("tooltip").id,
  );
  fireEvent.keyDown(button, { key: "Escape" });
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.pointerEnter(button);
  expect(screen.getByRole("tooltip")).toHaveTextContent("Edit");
  fireEvent.scroll(window);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  fireEvent.click(button);
  expect(edit).toHaveBeenCalledTimes(1);
});
it("keeps lifecycle controls labeled and distinguishes activation from deactivation", () => {
  render(
    <>
      <ActionButton action="activate" />
      <ActionButton action="deactivate" />
      <ActionButton action="status" />
    </>,
  );
  expect(screen.getByRole("button", { name: "Activate" })).toHaveClass(
    "bg-surface",
  );
  expect(screen.getByRole("button", { name: "Deactivate" })).toHaveClass(
    "bg-surface",
  );
  expect(
    screen.getByRole("button", { name: "Activate" }).querySelector("svg"),
  ).toHaveClass("text-success");
  expect(
    screen.getByRole("button", { name: "Deactivate" }).querySelector("svg"),
  ).toHaveClass("text-destructive");
  expect(screen.getByRole("button", { name: "Change status" })).toHaveClass(
    "bg-surface",
  );
});
it("preserves a disabled loading icon action and its accessible label", () => {
  const open = vi.fn();
  render(<ActionButton action="view" loading onClick={open} />);
  const button = screen.getByRole("button", { name: "View" });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute("aria-busy", "true");
  fireEvent.click(button);
  expect(open).not.toHaveBeenCalled();
});
