// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RecordActions } from "@/components/ui/record-actions";

afterEach(cleanup);
it("supports keyboard navigation, Escape focus restoration and invoking a mobile action once", () => {
  const edit = vi.fn();
  const status = vi.fn();
  render(
    <RecordActions
      name="Family escape"
      canUpdate
      onDetails={vi.fn()}
      onEdit={edit}
      onStatus={status}
    />,
  );
  const trigger = screen.getByRole("button", {
    name: "More actions for Family escape",
  });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowDown" });
  expect(screen.getByRole("menuitem", { name: "Change status" })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  expect(edit).not.toHaveBeenCalled();
  expect(status).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("menuitem", { name: "Change status" }));
  expect(status).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});
it("dismisses on outside interaction, scrolling and resizing", () => {
  render(
    <RecordActions
      name="Day tour"
      canUpdate
      onDetails={vi.fn()}
      onEdit={vi.fn()}
      onStatus={vi.fn()}
    />,
  );
  const trigger = screen.getByRole("button", {
    name: "More actions for Day tour",
  });
  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent.scroll(window);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  fireEvent.click(trigger);
  fireEvent(window, new Event("resize"));
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});
it("keeps only Details for staff without update permission", () => {
  const details = vi.fn();
  render(
    <RecordActions
      name="Day tour"
      canUpdate={false}
      onDetails={details}
      onEdit={vi.fn()}
      onStatus={vi.fn()}
    />,
  );
  expect(screen.getAllByRole("button")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Details" }));
  expect(details).toHaveBeenCalledTimes(1);
});
