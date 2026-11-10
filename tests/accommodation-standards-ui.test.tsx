// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AccommodationTypeFormDialog,
  AccommodationTypesView,
} from "@/app/(dashboard)/accommodations/components/accommodation-types-view";
import type { AccommodationType } from "@/lib/accommodations/types";

const mocks = vi.hoisted(() => ({
  listAccommodationTypes: vi.fn(),
  getAccommodationType: vi.fn(),
  listAmenities: vi.fn(),
  listHousekeepingMaterials: vi.fn(),
  getAccommodationTypeMaterialStandards: vi.fn(),
  replaceAccommodationTypeMaterialStandards: vi.fn(),
}));

vi.mock("@/lib/accommodations/accommodations-api", async (original) => ({
  ...(await original<object>()),
  listAccommodationTypes: mocks.listAccommodationTypes,
  getAccommodationType: mocks.getAccommodationType,
  listAmenities: mocks.listAmenities,
}));

vi.mock("@/lib/housekeeping", async (original) => ({
  ...(await original<object>()),
  listHousekeepingMaterials: mocks.listHousekeepingMaterials,
  getAccommodationTypeMaterialStandards:
    mocks.getAccommodationTypeMaterialStandards,
  replaceAccommodationTypeMaterialStandards:
    mocks.replaceAccommodationTypeMaterialStandards,
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: [
        "accommodations:read",
        "accommodations:update",
        "housekeeping:configure",
        "housekeeping-inventory:read",
      ],
    },
  }),
}));

const room: AccommodationType = {
  id: "room-1",
  name: "Seaside",
  description: null,
  maxGuests: 4,
  status: "ACTIVE",
  amenities: [],
  unitCount: 1,
  activeUnitCount: 1,
  images: [],
  createdAt: "2026-10-14T00:00:00Z",
  updatedAt: "2026-10-14T00:00:00Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listAccommodationTypes.mockResolvedValue({
    data: [room],
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
  mocks.getAccommodationType.mockResolvedValue(room);
  mocks.listAmenities.mockResolvedValue({ data: [] });
  mocks.listHousekeepingMaterials.mockResolvedValue({
    data: [
      {
        id: "material-1",
        sku: "TOWEL",
        name: "Bath towel",
        description: null,
        kind: "CONSUMABLE",
        unit: { id: "unit-1", code: "PCS", symbol: null, isActive: true },
        lowStockThreshold: "1",
        onHandQuantity: "10",
        inUseQuantity: "0",
        balances: [],
        stockState: "IN_STOCK",
        status: "ACTIVE",
        createdAt: "2026-10-14T00:00:00Z",
        updatedAt: "2026-10-14T00:00:00Z",
      },
    ],
  });
  mocks.getAccommodationTypeMaterialStandards.mockResolvedValue({
    accommodationTypeId: room.id,
    materials: [
      {
        material: {
          id: "material-1",
          sku: "TOWEL",
          name: "Bath towel",
          kind: "CONSUMABLE",
          unit: { id: "unit-1", code: "PCS", symbol: null },
        },
        quantity: "1",
      },
    ],
  });
  mocks.replaceAccommodationTypeMaterialStandards.mockResolvedValue({
    accommodationTypeId: room.id,
    materials: [],
  });
});

afterEach(cleanup);

describe("accommodation room standards form", () => {
  it("shows configured room standards in the details modal", async () => {
    render(<AccommodationTypesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Details" }));

    expect(
      await screen.findByText("Bath towel (PCS)", { exact: true }),
    ).toBeInTheDocument();
    expect(screen.getByText("Room standard materials")).toBeInTheDocument();
    expect(screen.getByText("1", { exact: true })).toBeInTheDocument();
  });

  it("saves standards-only edits without submitting an empty accommodation update", async () => {
    const onSubmit = vi.fn().mockResolvedValue({
      ...room,
      generatedUnits: [],
    });
    render(
      <AccommodationTypeFormDialog
        title="Edit accommodation type"
        item={room}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        onSaved={vi.fn()}
      />,
    );

    const quantity = await screen.findByRole("textbox", {
      name: "Room standard quantity 1",
    });
    fireEvent.change(quantity, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(
        mocks.replaceAccommodationTypeMaterialStandards,
      ).toHaveBeenCalledWith(room.id, {
        materials: [{ materialId: "material-1", quantity: "2" }],
      }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps editable rows beside validation errors and filters quantity input", async () => {
    const onSubmit = vi.fn();
    render(
      <AccommodationTypeFormDialog
        title="Edit accommodation type"
        item={room}
        onClose={vi.fn()}
        onSubmit={onSubmit}
        onSaved={vi.fn()}
      />,
    );

    const quantity = await screen.findByRole("textbox", {
      name: "Room standard quantity 1",
    });
    fireEvent.change(quantity, { target: { value: "12abc.3.4" } });
    expect(quantity).toHaveValue("12.34");

    fireEvent.change(quantity, { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Each room-standard line needs an active material and a positive quantity.",
    );
    expect(
      screen.getByRole("textbox", { name: "Room standard quantity 1" }),
    ).toHaveValue("0");
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
