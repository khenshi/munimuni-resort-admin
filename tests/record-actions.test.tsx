// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RecordActions } from "@/components/ui/record-actions";

afterEach(cleanup);
it("exposes all three catalog actions directly and invokes each once", () => {
  const details = vi.fn();
  const edit = vi.fn();
  const status = vi.fn();
  render(
    <RecordActions
      name="Family escape"
      canUpdate
      onDetails={details}
      onEdit={edit}
      onStatus={status}
    />,
  );
  expect(
    screen.queryByRole("button", { name: /More actions/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Details" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  const changeStatus = screen.getByRole("button", { name: "Change status" });
  expect(changeStatus).toHaveTextContent("");
  fireEvent.focus(changeStatus);
  expect(screen.getByRole("tooltip")).toHaveTextContent("Change status");
  fireEvent.click(changeStatus);
  expect(details).toHaveBeenCalledTimes(1);
  expect(edit).toHaveBeenCalledTimes(1);
  expect(status).toHaveBeenCalledTimes(1);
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
