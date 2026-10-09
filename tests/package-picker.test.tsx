// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PackagePicker } from "@/app/(dashboard)/bookings/components/package-picker";
import { Dialog } from "@/components/ui";
import type { PublicPackage } from "@/lib/catalog/types";

const packages = Array.from({ length: 12 }, (_, index) => ({
  id: `package-${index}`,
  name: `Package ${index + 1}`,
  type: index % 2 ? "OVERNIGHT" : "DAY_TOUR",
  pricingMode: index % 2 ? "FIXED" : "PER_PERSON",
  basePrice: "12000.00",
  weekdayPricePerGuest: "250.00",
  weekendPricePerGuest: "300.00",
})) as PublicPackage[];
afterEach(cleanup);
describe("booking package picker", () => {
  it("filters a larger catalog by name and package type and keeps the full list scrollable", () => {
    render(<PackagePicker packages={packages} value="" onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("combobox", { name: "Package" }));
    expect(screen.getAllByRole("option")).toHaveLength(12);
    expect(screen.getByRole("listbox")).toHaveClass(
      "max-h-60",
      "overflow-y-auto",
    );
    const search = screen.getByRole("combobox", { name: "Package" });
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    fireEvent.change(search, { target: { value: "overnight" } });
    expect(screen.getAllByRole("option")).toHaveLength(6);
    fireEvent.change(search, { target: { value: "Package 12" } });
    expect(screen.getAllByRole("option")).toHaveLength(1);
    fireEvent.change(search, { target: { value: "missing" } });
    expect(screen.getByRole("status")).toHaveTextContent(
      "No packages match your search.",
    );
  });
  it("selects by keyboard and shows the selected package in the same input", () => {
    const changed = vi.fn();
    const { rerender } = render(
      <PackagePicker packages={packages} value="" onChange={changed} />,
    );
    fireEvent.click(screen.getByRole("combobox", { name: "Package" }));
    const search = screen.getByRole("combobox", { name: "Package" });
    act(() => search.focus());
    fireEvent.keyDown(search, { key: "ArrowDown" });
    const secondOption = screen.getAllByRole("option")[1];
    expect(search).toHaveAttribute("aria-activedescendant", secondOption.id);
    fireEvent.keyDown(search, { key: "Enter" });
    expect(changed).toHaveBeenCalledWith("package-1");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(search).toHaveFocus();
    rerender(
      <PackagePicker
        packages={packages}
        value="package-1"
        onChange={changed}
      />,
    );
    expect(screen.getByRole("combobox", { name: "Package" })).toHaveValue(
      "Package 2",
    );
  });
  it("clears the selected ID when staff edits the package text", () => {
    const changed = vi.fn();
    const { rerender } = render(
      <PackagePicker
        packages={packages}
        value="package-0"
        onChange={changed}
      />,
    );
    const input = screen.getByRole("combobox", { name: "Package" });
    fireEvent.change(input, { target: { value: "overnight" } });
    expect(changed).toHaveBeenCalledWith("");
    rerender(<PackagePicker packages={packages} value="" onChange={changed} />);
    expect(input).toHaveValue("overnight");
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
    expect(screen.getAllByRole("option")).toHaveLength(6);
  });
  it("shows a starting price and closes its panel with Escape before dismissing the modal", () => {
    const close = vi.fn();
    render(
      <Dialog title="Create booking" onClose={close}>
        <PackagePicker packages={packages} value="" onChange={vi.fn()} />
      </Dialog>,
    );
    fireEvent.click(screen.getByRole("combobox", { name: "Package" }));
    expect(screen.getAllByText("From ₱250.00 per person")).toHaveLength(6);
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Package" }), {
      key: "Escape",
    });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Package" }), {
      key: "Escape",
    });
    expect(close).toHaveBeenCalledOnce();
  });
});
