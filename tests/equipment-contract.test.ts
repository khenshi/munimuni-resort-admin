import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEquipmentType,
  listEquipmentTypes,
  updateEquipmentType,
} from "@/lib/equipment/equipment-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const type = {
  id: "type-1",
  name: "Single Kayak",
  description: null,
  trackingMode: "INDIVIDUAL",
  capacity: 1,
  rentalIntervalMinutes: null,
  rentalPrice: "350.00",
  pricingMode: "PER_HOUR",
  status: "ACTIVE",
  stock: { total: 2, unavailable: 0, available: 2 },
  images: [],
  createdAt: "2026-10-17T00:00:00.000Z",
  updatedAt: "2026-10-17T00:00:00.000Z",
};

const page = {
  data: [type],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
};

beforeEach(() => vi.resetAllMocks());

describe("rental equipment contracts", () => {
  it("lists rental types without category query fields", async () => {
    mocks.apiRequest.mockResolvedValue(page);

    await listEquipmentTypes({
      search: "Kayak",
      trackingMode: "INDIVIDUAL",
      page: 2,
      limit: 10,
    });

    const url = new URL(
      mocks.apiRequest.mock.calls[0][0],
      "https://test.local",
    );
    expect(url.pathname).toBe("/equipment-types");
    expect(url.searchParams.get("search")).toBe("Kayak");
    expect(url.searchParams.get("trackingMode")).toBe("INDIVIDUAL");
    expect(url.searchParams.has("categoryId")).toBe(false);
  });

  it("requires a rental rate and pricing mode in type responses", async () => {
    for (const change of [
      { rentalPrice: null },
      { rentalPrice: "0.00" },
      { rentalPrice: "-1.00" },
      { rentalPrice: "1.000" },
      { pricingMode: null },
      { pricingMode: "PER_INTERVAL", rentalIntervalMinutes: null },
      { pricingMode: "PER_HOUR", rentalIntervalMinutes: 60 },
    ]) {
      mocks.apiRequest.mockResolvedValue({
        ...page,
        data: [{ ...type, ...change }],
      });

      await expect(listEquipmentTypes()).rejects.toMatchObject({ status: 502 });
      mocks.apiRequest.mockReset();
    }
  });

  it("creates a type with rental fields and no removed inputs", async () => {
    mocks.apiRequest.mockResolvedValue({
      ...type,
      generatedAssets: [{ id: "asset-1", code: "KAYAK-01" }],
    });

    const result = await createEquipmentType({
      name: "Single Kayak",
      trackingMode: "INDIVIDUAL",
      capacity: 1,
      rentalPrice: "350.00",
      pricingMode: "PER_HOUR",
      rentalIntervalMinutes: null,
      assetGeneration: { count: 3, codePrefix: "KAYAK" },
    });

    const body = JSON.parse(mocks.apiRequest.mock.calls[0][1].body);
    expect(body).toEqual({
      name: "Single Kayak",
      trackingMode: "INDIVIDUAL",
      capacity: 1,
      rentalPrice: "350.00",
      pricingMode: "PER_HOUR",
      rentalIntervalMinutes: null,
      assetGeneration: { count: 3, codePrefix: "KAYAK" },
    });
    expect(body).not.toHaveProperty("categoryId");
    expect(body).not.toHaveProperty("isRentable");
    expect(result.generatedAssets).toEqual([
      { id: "asset-1", code: "KAYAK-01" },
    ]);
  });

  it("creates a quantity type with optional initial stock", async () => {
    mocks.apiRequest.mockResolvedValue({
      ...type,
      trackingMode: "QUANTITY",
      generatedAssets: [],
    });

    await createEquipmentType({
      name: "Pool lounger",
      trackingMode: "QUANTITY",
      rentalPrice: "250.00",
      pricingMode: "PER_DAY",
      initialStock: { totalQuantity: 8, unavailableQuantity: 1 },
    });

    const body = JSON.parse(mocks.apiRequest.mock.calls[0][1].body);
    expect(body.initialStock).toEqual({
      totalQuantity: 8,
      unavailableQuantity: 1,
    });
    expect(body).not.toHaveProperty("assetGeneration");
  });

  it("updates rental fields without sending removed inputs", async () => {
    mocks.apiRequest.mockResolvedValue(type);

    await updateEquipmentType("type-1", {
      rentalPrice: "500.00",
      pricingMode: "PER_INTERVAL",
      rentalIntervalMinutes: 30,
    });

    const body = JSON.parse(mocks.apiRequest.mock.calls[0][1].body);
    expect(body).toEqual({
      rentalPrice: "500.00",
      pricingMode: "PER_INTERVAL",
      rentalIntervalMinutes: 30,
    });
    expect(body).not.toHaveProperty("categoryId");
    expect(body).not.toHaveProperty("isRentable");
  });
});
