// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_PAGE_SIZE, TablePagination } from "@/components/ui";

afterEach(cleanup);
it("defaults to ten rows, reports partial last-page ranges and prevents moving past the end", () => {
  const change = vi.fn();
  expect(DEFAULT_PAGE_SIZE).toBe(10);
  render(
    <TablePagination
      page={3}
      totalPages={3}
      total={24}
      count={4}
      onPageChange={change}
    />,
  );
  expect(screen.getByText("21–24 of 24 results")).toBeInTheDocument();
  expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(change).toHaveBeenCalledWith(2);
});
it("shows a stable empty footer and disables both directions on the first page", () => {
  render(
    <TablePagination
      page={1}
      totalPages={0}
      total={0}
      count={0}
      onPageChange={vi.fn()}
    />,
  );
  expect(screen.getByText("0–0 of 0 results")).toBeInTheDocument();
  expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});
it("honors custom sizes and offers size controls only when the caller supports them", () => {
  const sizeChange = vi.fn();
  render(
    <TablePagination
      page={2}
      totalPages={3}
      total={51}
      count={20}
      pageSize={20}
      onPageChange={vi.fn()}
      onPageSizeChange={sizeChange}
    />,
  );
  expect(screen.getByText("21–40 of 51 results")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox", { name: "Rows per page" }), {
    target: { value: "10" },
  });
  expect(sizeChange).toHaveBeenCalledWith(10);
});
it("blocks pagination and size changes while disabled", () => {
  render(
    <TablePagination
      page={2}
      totalPages={3}
      total={25}
      count={10}
      onPageChange={vi.fn()}
      onPageSizeChange={vi.fn()}
      disabled
    />,
  );
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  expect(
    screen.getByRole("combobox", { name: "Rows per page" }),
  ).toBeDisabled();
});
