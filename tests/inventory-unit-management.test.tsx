// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InventoryView } from "@/app/(dashboard)/inventory/components/inventory-view";

const mocks = vi.hoisted(() => ({
  configure: true,
  units: vi.fn(),
  materials: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: [
        "housekeeping:inventory:read",
        ...(mocks.configure ? ["housekeeping:configure"] : []),
      ],
    },
  }),
}));
vi.mock("@/lib/housekeeping", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listHousekeepingMaterials: mocks.materials,
  listHousekeepingMaterialUnits: mocks.units,
}));
const result = {
  data: [{ id: "unit-1", code: "PCS", symbol: "pcs", isActive: true }],
  pagination: { total: 1, totalPages: 1 },
};
beforeEach(() => {
  mocks.configure = true;
  mocks.materials.mockResolvedValue({
    data: [],
    pagination: { total: 0, totalPages: 0 },
  });
  mocks.units.mockResolvedValue(result);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("material unit management", () => {
  it("opens units on demand and returns from Add/Edit to the management list", async () => {
    render(<InventoryView />);
    await waitFor(() => expect(mocks.units).toHaveBeenCalled());
    expect(
      screen.queryByRole("region", { name: "Material units table" }),
    ).not.toBeInTheDocument();
    expect(mocks.units).not.toHaveBeenCalledWith(
      expect.objectContaining({ limit: 10 }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Manage units" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Material units",
    });
    await within(dialog).findByRole("region", { name: "Material units table" });
    expect(mocks.units).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 10 }),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Add unit" }));
    expect(
      screen.queryByRole("dialog", { name: "Material units" }),
    ).not.toBeInTheDocument();
    const add = screen.getByRole("dialog", { name: "Add material unit" });
    fireEvent.click(within(add).getByRole("button", { name: "Cancel" }));
    const list = screen.getByRole("dialog", { name: "Material units" });
    fireEvent.click(within(list).getByRole("button", { name: "Edit" }));
    const edit = screen.getByRole("dialog", { name: "Edit material unit" });
    expect(within(edit).getByDisplayValue("pcs")).toBeInTheDocument();
    fireEvent.click(within(edit).getByRole("button", { name: "Cancel" }));
    const closeButtons = within(
      screen.getByRole("dialog", { name: "Material units" }),
    ).getAllByRole("button", { name: "Close" });
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not expose unit management to staff without configuration permission", async () => {
    mocks.configure = false;
    render(<InventoryView />);
    await waitFor(() => expect(mocks.materials).toHaveBeenCalled());
    expect(
      screen.queryByRole("button", { name: "Manage units" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Material units table" }),
    ).not.toBeInTheDocument();
  });

  it("shows a unit-loading failure with Retry instead of an empty list", async () => {
    mocks.units.mockImplementation(({ limit }) =>
      limit === 10
        ? Promise.reject(new Error("Unavailable"))
        : Promise.resolve(result),
    );
    render(<InventoryView />);
    fireEvent.click(screen.getByRole("button", { name: "Manage units" }));
    const dialog = screen.getByRole("dialog", { name: "Material units" });
    await within(dialog).findByRole("alert");
    mocks.units.mockResolvedValue(result);
    fireEvent.click(within(dialog).getByRole("button", { name: "Retry" }));
    await within(dialog).findByRole("region", { name: "Material units table" });
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
  });
});
