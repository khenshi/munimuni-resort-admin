// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EquipmentAssetsView } from "@/app/(dashboard)/equipment/components/equipment-assets-view";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  listEquipmentAssets: vi.fn(),
  listEquipmentTypes: vi.fn(),
  updateEquipmentAsset: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: ["equipment:read", "equipment:create", "equipment:update"],
    },
  }),
}));

vi.mock("@/lib/equipment/equipment-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listEquipmentAssets: mocks.listEquipmentAssets,
  listEquipmentTypes: mocks.listEquipmentTypes,
  updateEquipmentAsset: mocks.updateEquipmentAsset,
}));

const type = {
  id: "type-1",
  name: "Kayak",
  description: null,
  trackingMode: "INDIVIDUAL" as const,
  capacity: 1,
  rentalIntervalMinutes: null,
  rentalPrice: "350.00",
  pricingMode: "PER_HOUR" as const,
  status: "ACTIVE" as const,
  stock: { total: 1, available: 1, unavailable: 0 },
  images: [],
  createdAt: "2026-10-17T00:00:00.000Z",
  updatedAt: "2026-10-17T00:00:00.000Z",
};

const asset = {
  id: "asset-1",
  equipmentType: {
    id: type.id,
    name: type.name,
    trackingMode: type.trackingMode,
    status: type.status,
  },
  images: [],
  code: "KAYAK-01",
  condition: "GOOD" as const,
  status: "AVAILABLE" as const,
  notes: null,
  createdAt: "2026-10-17T00:00:00.000Z",
  updatedAt: "2026-10-17T00:00:00.000Z",
};

beforeEach(() => {
  mocks.listEquipmentAssets.mockResolvedValue({
    data: [asset],
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
  mocks.listEquipmentTypes.mockResolvedValue({
    data: [type],
    pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
  });
});

afterEach(() => {
  cleanup();
  mocks.listEquipmentAssets.mockReset();
  mocks.listEquipmentTypes.mockReset();
  mocks.updateEquipmentAsset.mockReset();
});

describe("equipment asset form", () => {
  it("shows a no-changes message without submitting an unchanged edit", async () => {
    render(<EquipmentAssetsView />);
    const row = (await screen.findByText("KAYAK-01")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Edit" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Save asset" }));

    expect(mocks.updateEquipmentAsset).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No changes were made.",
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("sends only changed fields when saving an edit", async () => {
    mocks.updateEquipmentAsset.mockResolvedValue(asset);
    render(<EquipmentAssetsView />);
    const row = (await screen.findByText("KAYAK-01")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Edit" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Notes" }), {
      target: { value: "Near the launch dock" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save asset" }));

    expect(mocks.updateEquipmentAsset).toHaveBeenCalledWith("asset-1", {
      notes: "Near the launch dock",
    });
  });

  it("preserves a non-duplicate backend conflict message", async () => {
    mocks.updateEquipmentAsset.mockRejectedValue(
      new ApiRequestError({
        status: 409,
        message:
          "Return rented equipment before changing its identity, condition or status",
      }),
    );
    render(<EquipmentAssetsView />);
    const row = (await screen.findByText("KAYAK-01")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Edit" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Status" }), {
      target: { value: "MAINTENANCE" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save asset" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Return rented equipment before changing its identity, condition or status",
    );
    expect(screen.getByRole("alert")).not.toHaveTextContent(
      "code already exists",
    );
  });
});
