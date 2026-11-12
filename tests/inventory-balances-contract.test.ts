import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  listInventoryLocations,
  listHousekeepingMaterialBalances,
  parseMaterialBalance,
} from "@/lib/housekeeping/material-balances-api";

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<object>()),
  apiRequest: mocks.request,
}));
const location = {
  id: "room-location",
  type: "ROOM",
  name: "Room 101",
  accommodationUnitId: "room-1",
  accommodationUnit: { id: "room-1", code: "101", name: "Room 101" },
};
beforeEach(() => vi.resetAllMocks());
describe("location balance contracts", () => {
  it("loads every page of locations for staff selectors", async () => {
    mocks.request
      .mockResolvedValueOnce({
        data: [location],
        pagination: { totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [{ ...location, id: "room-location-2", name: "Room 102" }],
        pagination: { totalPages: 2 },
      });
    expect(await listInventoryLocations()).toHaveLength(2);
    expect(mocks.request.mock.calls.map(([path]) => path)).toEqual([
      "/housekeeping/inventory-locations?page=1&limit=100",
      "/housekeeping/inventory-locations?page=2&limit=100",
    ]);
  });
  it("preserves server balance pagination and task-adjusted availability", async () => {
    mocks.request.mockResolvedValue({
      data: [
        {
          id: "balance",
          quantity: "5",
          availableQuantity: "2",
          location,
          material: {
            id: "material",
            sku: "TOWEL",
            name: "Towel",
            kind: "REUSABLE",
            purpose: "LINEN",
            unit: { id: "piece", code: "PIECE", symbol: "pc" },
          },
        },
      ],
      pagination: { page: 2, limit: 10, total: 11, totalPages: 2 },
    });
    const result = await listHousekeepingMaterialBalances({
      locationId: location.id,
      includeZero: false,
      page: 2,
      limit: 10,
    });
    expect(result.data[0]).toMatchObject({
      quantity: "5",
      availableQuantity: "2",
    });
    expect(result.pagination.total).toBe(11);
    expect(mocks.request).toHaveBeenCalledWith(
      "/housekeeping/material-balances?locationId=room-location&includeZero=false&page=2&limit=10",
    );
  });
  it.each([
    { quantity: -1 },
    { quantity: "-1" },
    { availableQuantity: "0.0001" },
    {
      location: {
        ...location,
        accommodationUnitId: null,
        accommodationUnit: null,
      },
    },
  ])("rejects malformed balances %j", (override) => {
    expect(() =>
      parseMaterialBalance({
        id: "balance",
        quantity: "5",
        availableQuantity: "2",
        location,
        ...override,
      }),
    ).toThrow();
  });
});
