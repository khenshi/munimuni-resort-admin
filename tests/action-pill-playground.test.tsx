// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ActionPill } from "@/app/(dashboard)/design-system/action-pill-playground";

afterEach(cleanup);

it("names each icon action and routes view/edit selections", () => {
  const select = vi.fn();
  render(<ActionPill name="Sample" onAction={select} />);
  fireEvent.click(screen.getByRole("button", { name: "View Sample" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit Sample" }));
  expect(select.mock.calls).toEqual([["View"], ["Edit"]]);
});

it("supports keyboard menu navigation, selection and focus restoration", () => {
  const select = vi.fn();
  render(<ActionPill name="Sample" onAction={select} />);
  const trigger = screen.getByRole("button", {
    name: "More actions for Sample",
  });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: "ArrowDown" });
  expect(screen.getByRole("menuitem", { name: "Deactivate" })).toHaveFocus();
  fireEvent.click(document.activeElement!);
  expect(select).toHaveBeenCalledWith("Deactivate");
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  fireEvent.keyDown(trigger, { key: "ArrowUp" });
  expect(screen.getByRole("menuitem", { name: "Deactivate" })).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: "Escape" });
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
});

it("dismisses on outside interaction and viewport changes", () => {
  render(<ActionPill name="Sample" onAction={() => {}} />);
  const trigger = screen.getByRole("button", {
    name: "More actions for Sample",
  });
  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent.resize(window);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});
