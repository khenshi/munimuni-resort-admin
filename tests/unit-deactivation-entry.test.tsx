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
import { AccommodationUnitsView } from "@/app/(dashboard)/accommodations/components/accommodation-units-view";
const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  list: vi.fn(),
  patch: vi.fn(),
  preview: vi.fn(),
  confirm: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
vi.mock("@/lib/accommodations/accommodations-api", () => ({
  listAccommodationUnits: mocks.list,
  listAccommodationTypes: vi.fn().mockResolvedValue({ data: [] }),
  updateAccommodationUnit: mocks.patch,
}));
vi.mock("@/lib/accommodations/unit-deactivation", async (original) => ({
  ...(await original<object>()),
  getDeactivationPreview: mocks.preview,
  deactivateUnit: mocks.confirm,
}));
const unit = {
  id: "unit",
  code: "D-01",
  name: "Room",
  status: "ACTIVE",
  description: null,
  accommodationType: { id: "type", name: "Deluxe", maxGuests: 4 },
  housekeepingStatus: "CLEAN",
  housekeepingTask: null,
};
beforeEach(() => {
  mocks.permissions = [
    "accommodations:read",
    "accommodations:update",
    "reservations:read",
    "reservations:assign",
  ];
  mocks.list.mockReset().mockResolvedValue({
    data: [unit],
    pagination: { total: 1, totalPages: 1 },
  });
  mocks.patch.mockReset().mockResolvedValue(unit);
  mocks.confirm.mockReset().mockResolvedValue(undefined);
  mocks.preview.mockReset().mockResolvedValue({
    unit: { ...unit, accommodationTypeId: "type" },
    previewToken: "a".repeat(64),
    affectedReservations: [],
    validPaymentRequestHolds: [],
    unresolvedAssignmentIds: [],
    catalogBlocker: null,
    hasCheckedInOccupant: false,
    canDeactivate: true,
  });
});
afterEach(cleanup);
async function statusDialog() {
  render(<AccommodationUnitsView />);
  fireEvent.click(await screen.findByRole("button", { name: "Change status" }));
  return screen.getByRole("dialog");
}
describe("Physical Units deactivation entry point", () => {
  it("uses preview and POST for Inactive, shows success and refreshes inventory", async () => {
    const dialog = await statusDialog();
    fireEvent.change(within(dialog).getByRole("combobox"), {
      target: { value: "INACTIVE" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Change status" }),
    );
    fireEvent.change(
      await screen.findByRole("textbox", { name: "Deactivation reason" }),
      {
        target: { value: "Scheduled repairs" },
      },
    );
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm deactivation" }),
    );
    await screen.findByText(/status changed to inactive/i);
    expect(mocks.patch).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
  });
  it.each(["reservations:read", "reservations:assign", "accommodations:read"])(
    "disables deactivation without %s",
    async (permission) => {
      mocks.permissions = mocks.permissions.filter((p) => p !== permission);
      const dialog = await statusDialog();
      expect(
        within(dialog).getByRole("option", { name: "Inactive" }),
      ).toBeDisabled();
      expect(mocks.preview).not.toHaveBeenCalled();
    },
  );
  it("preserves the existing Maintenance update workflow", async () => {
    const dialog = await statusDialog();
    fireEvent.change(within(dialog).getByRole("combobox"), {
      target: { value: "MAINTENANCE" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Change status" }),
    );
    await waitFor(() =>
      expect(mocks.patch).toHaveBeenCalledWith("unit", {
        status: "MAINTENANCE",
      }),
    );
    expect(mocks.preview).not.toHaveBeenCalled();
  });
});
