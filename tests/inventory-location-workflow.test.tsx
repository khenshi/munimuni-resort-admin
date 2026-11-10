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
import {
  TaskCompletionDialog,
  TaskCancelDialog,
} from "@/app/(dashboard)/housekeeping/components/task-settlement-dialog";
import { InventoryMovementDialog } from "@/app/(dashboard)/inventory/components/inventory-movement-dialog";
import { ApiRequestError } from "@/lib/api";
import type {
  HousekeepingMaterial,
  HousekeepingTask,
} from "@/lib/housekeeping";

const mocks = vi.hoisted(() => ({
  preview: vi.fn(),
  complete: vi.fn(),
  cancel: vi.fn(),
  locations: vi.fn(),
  tasks: vi.fn(),
  returned: vi.fn(),
}));
vi.mock("@/lib/housekeeping", async (original) => ({
  ...(await original<object>()),
  previewHousekeepingTaskCompletion: mocks.preview,
  completeHousekeepingTask: mocks.complete,
  cancelHousekeepingTask: mocks.cancel,
  listInventoryLocations: mocks.locations,
  listHousekeepingTasks: mocks.tasks,
  returnHousekeepingMaterials: mocks.returned,
}));
const room = {
  id: "room-location",
  type: "ROOM",
  name: "Room 101",
  accommodationUnitId: "unit-1",
  accommodationUnit: { id: "unit-1", code: "101", name: "Room 101" },
} as const;
const stockroom = {
  id: "stockroom",
  type: "STOCKROOM",
  name: "Stockroom",
  accommodationUnitId: null,
  accommodationUnit: null,
} as const;
const material = {
  id: "towels",
  sku: "TOWEL",
  name: "Towels",
  kind: "REUSABLE",
  status: "ACTIVE",
  unit: { id: "piece", code: "PIECE", symbol: "pc", isActive: true },
  balances: [
    { id: "balance", quantity: "5", availableQuantity: "5", location: room },
  ],
} as HousekeepingMaterial;
const task = {
  id: "task-1",
  version: 3,
  accommodationUnit: { id: "unit-1" },
} as HousekeepingTask;
const run = async (operation: () => Promise<HousekeepingTask>) => {
  await operation();
  return true;
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.preview.mockResolvedValue({
    version: 3,
    canComplete: true,
    blockers: [],
    outstandingAllocations: [
      { id: "allocation", material, quantity: "5", location: room },
    ],
  });
  mocks.complete.mockResolvedValue(task);
  mocks.cancel.mockResolvedValue(task);
  mocks.locations.mockResolvedValue([stockroom, room]);
  mocks.tasks.mockResolvedValue({ data: [], pagination: { totalPages: 0 } });
  mocks.returned.mockResolvedValue({});
});
afterEach(cleanup);

describe("location-based stock workflow", () => {
  it("allows a linked task to return its own allocated supplies alongside free stock", async () => {
    mocks.tasks.mockResolvedValue({
      data: [
        {
          ...task,
          status: "IN_PROGRESS",
          accommodationUnit: { id: "unit-1", name: "Room 101" },
        },
      ],
      pagination: { totalPages: 1 },
    });
    mocks.preview.mockResolvedValue({
      outstandingAllocations: [
        { id: "allocation", material, quantity: "3", location: room },
      ],
    });
    const assigned = {
      ...material,
      balances: [{ ...material.balances[0], availableQuantity: "2" }],
    };
    render(
      <InventoryMovementDialog
        action="return"
        materials={[assigned]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
        onConflict={vi.fn()}
      />,
    );
    await screen.findByRole("option", { name: "Room 101 (101)" });
    fireEvent.change(screen.getByLabelText(/^From location/), {
      target: { value: room.id },
    });
    fireEvent.change(screen.getByLabelText(/^Material/), {
      target: { value: material.id },
    });
    fireEvent.change(screen.getByLabelText(/^Quantity/), {
      target: { value: "5" },
    });
    await screen.findAllByRole("option", { name: /Room 101 - Housekeeping/ });
    fireEvent.change(screen.getByLabelText("Housekeeping task (optional)"), {
      target: { value: task.id },
    });
    await waitFor(() =>
      expect(screen.getByText(/Available: 5 pc/)).toBeVisible(),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Review stock change" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm stock change" }),
    );
    await waitFor(() =>
      expect(mocks.returned).toHaveBeenCalledWith(
        expect.objectContaining({
          housekeepingTaskId: task.id,
          lines: [{ materialId: material.id, quantity: "5" }],
        }),
      ),
    );
  });
  it("splits a combined task allocation between keep, laundry, and disposal", async () => {
    render(<TaskCompletionDialog task={task} onClose={vi.fn()} onRun={run} />);
    const section = await screen.findByRole("region", {
      name: "Towels settlement",
    });
    const scope = within(section);
    fireEvent.change(scope.getByLabelText("Return unused"), {
      target: { value: "" },
    });
    fireEvent.change(scope.getByLabelText("Keep in room"), {
      target: { value: "2" },
    });
    fireEvent.change(scope.getByLabelText("Send to laundry"), {
      target: { value: "2" },
    });
    fireEvent.change(scope.getByLabelText("Damaged or lost"), {
      target: { value: "1" },
    });
    fireEvent.change(scope.getByLabelText(/^Damage or loss reason/), {
      target: { value: "Torn" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Complete task" }));
    await waitFor(() =>
      expect(mocks.complete).toHaveBeenCalledWith(
        "task-1",
        expect.objectContaining({
          expectedVersion: 3,
          dispositions: [
            {
              sourceAllocationId: "allocation",
              quantity: "2",
              type: "KEEP_IN_ROOM",
            },
            {
              sourceAllocationId: "allocation",
              quantity: "2",
              type: "TRANSFER",
              destinationLocation: "LAUNDRY",
            },
            {
              sourceAllocationId: "allocation",
              quantity: "1",
              type: "DISPOSE",
              reason: "Torn",
            },
          ],
        }),
      ),
    );
    expect(mocks.complete.mock.calls[0][1]).not.toHaveProperty(
      "sourceHoldingId",
    );
  });
  it("blocks incomplete accounting and preserves quantities", async () => {
    render(<TaskCompletionDialog task={task} onClose={vi.fn()} onRun={run} />);
    const returned = await screen.findByLabelText("Return unused");
    fireEvent.change(returned, { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Complete task" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "account for exactly 5",
    );
    expect(returned).toHaveValue("4");
    expect(mocks.complete).not.toHaveBeenCalled();
  });
  it("cancels with a settlement and explicit readiness reason", async () => {
    render(
      <TaskCancelDialog
        task={task}
        onClose={vi.fn()}
        onRun={run}
        isAdministrator
      />,
    );
    await screen.findByLabelText("Return unused");
    fireEvent.change(screen.getByLabelText(/^Cancellation reason/), {
      target: { value: "Duplicate work" },
    });
    fireEvent.click(
      screen.getByLabelText("Verify the room is ready after cancellation"),
    );
    fireEvent.change(screen.getByLabelText(/^Readiness reason/), {
      target: { value: "Inspected by manager" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel task" }));
    await waitFor(() =>
      expect(mocks.cancel).toHaveBeenCalledWith(
        "task-1",
        expect.objectContaining({
          reason: "Duplicate work",
          verifyRoomReady: true,
          readinessReason: "Inspected by manager",
          dispositions: [
            {
              sourceAllocationId: "allocation",
              type: "RETURN_TO_STOCK",
              quantity: "5",
            },
          ],
        }),
      ),
    );
  });
  it("returns four from the combined room balance using a location ID", async () => {
    render(
      <InventoryMovementDialog
        action="return"
        materials={[material]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
        onConflict={vi.fn()}
      />,
    );
    await screen.findByRole("option", { name: "Room 101 (101)" });
    fireEvent.change(screen.getByLabelText(/^From location/), {
      target: { value: room.id },
    });
    fireEvent.change(screen.getByLabelText(/^Material/), {
      target: { value: material.id },
    });
    fireEvent.change(screen.getByLabelText(/^Quantity/), {
      target: { value: "4" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Review stock change" }),
    );
    expect(mocks.returned).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm stock change" }),
    );
    await waitFor(() =>
      expect(mocks.returned).toHaveBeenCalledWith(
        expect.objectContaining({
          sourceLocationId: room.id,
          type: "RETURN_TO_STOCK",
          lines: [{ materialId: material.id, quantity: "4" }],
        }),
      ),
    );
  });
  it("retains a failed stock command's idempotency key for the same retry", async () => {
    mocks.returned.mockRejectedValueOnce(
      new ApiRequestError({ status: 502, message: "Unavailable" }),
    );
    render(
      <InventoryMovementDialog
        action="return"
        materials={[material]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
        onConflict={vi.fn()}
      />,
    );
    await screen.findByRole("option", { name: "Room 101 (101)" });
    fireEvent.change(screen.getByLabelText(/^From location/), {
      target: { value: room.id },
    });
    fireEvent.change(screen.getByLabelText(/^Material/), {
      target: { value: material.id },
    });
    fireEvent.change(screen.getByLabelText(/^Quantity/), {
      target: { value: "4" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Review stock change" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm stock change" }),
    );
    await screen.findByRole("alert");
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm stock change" }),
    );
    await waitFor(() => expect(mocks.returned).toHaveBeenCalledTimes(2));
    expect(mocks.returned.mock.calls[1][0].idempotencyKey).toBe(
      mocks.returned.mock.calls[0][0].idempotencyKey,
    );
  });
});
