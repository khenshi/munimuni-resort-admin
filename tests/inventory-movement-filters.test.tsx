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
import { afterEach, describe, expect, it, vi } from "vitest";
import { MaterialMovementsView } from "@/app/(dashboard)/inventory/components/material-movements-view";

const mocks = vi.hoisted(() => ({ list: vi.fn(), get: vi.fn() }));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: [] } }),
}));
vi.mock("@/lib/housekeeping", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listHousekeepingMaterialMovements: mocks.list,
  getHousekeepingMaterialMovement: mocks.get,
  listInventoryLocations: vi.fn().mockResolvedValue([]),
}));
afterEach(() => {
  cleanup();
  mocks.list.mockReset();
  mocks.get.mockReset();
});

function renderMovements() {
  mocks.list.mockResolvedValue({
    data: [],
    pagination: { total: 0, totalPages: 0 },
  });
  render(<MaterialMovementsView materials={[]} onMovementRecorded={vi.fn()} />);
}

describe("inventory movement filters", () => {
  it("keeps detailed filters collapsed and retains active criteria when closed", async () => {
    renderMovements();
    const more = screen.getByRole("button", { name: "More filters" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByLabelText("Filter material movements by material"),
    ).toBeVisible();
    expect(
      screen.getByLabelText("Filter material movements by type"),
    ).toBeVisible();
    expect(
      screen.getByLabelText("Filter material movements from date"),
    ).toBeVisible();
    expect(
      screen.getByLabelText("Filter material movements to date"),
    ).toBeVisible();
    const location = screen.getByLabelText(
      "Filter material movements by location",
    );
    expect(location).not.toBeVisible();
    fireEvent.click(more);
    expect(location).toBeVisible();
    expect(
      within(
        screen.getByLabelText("Filter material movements by specific location"),
      ).getByRole("option", { name: "All locations" }),
    ).toBeInTheDocument();
    fireEvent.change(location, { target: { value: "LAUNDRY" } });
    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ location: "LAUNDRY" }),
      ),
    );
    expect(more).toHaveTextContent("More filters (1)");
    fireEvent.click(more);
    expect(location).not.toBeVisible();
    expect(screen.getByText("1 active filter")).toBeVisible();
    expect(location).toHaveValue("LAUNDRY");
  });

  it("clears visible and hidden filters and preserves Manila date boundaries", async () => {
    renderMovements();
    fireEvent.change(
      screen.getByLabelText("Filter material movements by type"),
      { target: { value: "ISSUE" } },
    );
    fireEvent.change(
      screen.getByLabelText("Filter material movements from date"),
      { target: { value: "2026-11-02" } },
    );
    fireEvent.change(
      screen.getByLabelText("Filter material movements to date"),
      { target: { value: "2026-11-03" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "More filters" }));
    fireEvent.change(
      screen.getByLabelText(
        "Filter material movements by created by user name",
      ),
      { target: { value: "Alex" } },
    );
    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          type: "ISSUE",
          createdByName: "Alex",
          from: "2026-11-01T16:00:00.000Z",
          to: "2026-11-03T15:59:59.999Z",
        }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "More filters (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith({
        type: undefined,
        materialId: undefined,
        location: undefined,
        accommodationUnitId: undefined,
        locationId: undefined,
        housekeepingTaskId: undefined,
        createdByName: undefined,
        from: undefined,
        to: undefined,
        page: 1,
        limit: 10,
      }),
    );
    expect(
      screen.getByRole("button", { name: "Clear filters" }),
    ).toBeDisabled();
    expect(screen.queryByText(/active filters/)).not.toBeInTheDocument();
  });
});

describe("movement detail stock changes", () => {
  it("starts collapsed and expands each material independently", async () => {
    const movement = {
      id: "movement-1",
      type: "ISSUE",
      reference: null,
      reason: null,
      housekeepingTaskId: null,
      sourceMovementId: null,
      createdAt: "2026-11-02T02:00:00Z",
      createdBy: { firstName: "Alex", lastName: "Santos" },
      lines: ["Towels", "Bedsheets"].map((name, index) => ({
        id: `line-${index}`,
        material: {
          name,
          sku: `SKU-${index}`,
          unit: { code: "PCS", symbol: "pcs" },
        },
        quantity: "5",
        beforeQuantity: "20",
        afterQuantity: "15",
        beforeInUseQuantity: "0",
        afterInUseQuantity: "5",
        sourceLocation: null,
        destinationLocation: null,
      })),
    };
    mocks.list.mockResolvedValue({
      data: [movement],
      pagination: { total: 1, totalPages: 1 },
    });
    mocks.get.mockResolvedValue(movement);
    render(
      <MaterialMovementsView materials={[]} onMovementRecorded={vi.fn()} />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Material movement",
    });
    expect(within(dialog).queryByRole("table")).not.toBeInTheDocument();
    const summaries = dialog.querySelectorAll("summary");
    expect(summaries).toHaveLength(2);
    const first = summaries[0].closest("details")!;
    const second = summaries[1].closest("details")!;
    expect(first).not.toHaveAttribute("open");
    expect(second).not.toHaveAttribute("open");
    fireEvent.click(summaries[0]);
    expect(first).toHaveAttribute("open");
    expect(second).not.toHaveAttribute("open");
    expect(within(first).getByText("Available before")).toBeVisible();
    expect(within(second).getByText("Available before")).not.toBeVisible();
    fireEvent.click(summaries[0]);
    expect(first).not.toHaveAttribute("open");
  });
});
