import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  HousekeepingInventoryLocation,
  HousekeepingMaterialBalance,
  HousekeepingMaterialBalanceList,
  HousekeepingMaterialBalanceListQuery,
} from "./types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "Inventory location balances could not be read. Please refresh.",
  });
}

function quantity(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,11}(?:\.\d{1,3})?$/.test(value);
}

export function parseInventoryLocation(
  value: unknown,
): HousekeepingInventoryLocation {
  if (
    !record(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    !["STOCKROOM", "ROOM", "LAUNDRY", "MAINTENANCE", "GENERAL_USE"].includes(
      String(value.type),
    ) ||
    !(
      value.accommodationUnitId === null ||
      typeof value.accommodationUnitId === "string"
    )
  )
    invalid();
  const room = value.accommodationUnit;
  if (!(
    room === null ||
    (record(room) &&
      typeof room.id === "string" &&
      typeof room.code === "string" &&
      typeof room.name === "string")
  ))
    invalid();
  if (value.type === "ROOM" && (!room || !value.accommodationUnitId)) invalid();
  return value as unknown as HousekeepingInventoryLocation;
}

export function parseMaterialBalance(
  value: unknown,
): HousekeepingMaterialBalance {
  if (
    !record(value) ||
    typeof value.id !== "string" ||
    !quantity(value.quantity) ||
    !quantity(value.availableQuantity)
  )
    invalid();
  return {
    id: value.id,
    quantity: value.quantity,
    availableQuantity: value.availableQuantity,
    location: parseInventoryLocation(value.location),
  };
}

export function parseMaterialBalanceList(
  value: unknown,
): HousekeepingMaterialBalanceList {
  if (
    !record(value) ||
    !Array.isArray(value.data) ||
    !record(value.pagination) ||
    !["page", "limit", "total", "totalPages"].every((key) =>
      Number.isInteger((value.pagination as Record<string, unknown>)[key]),
    )
  )
    invalid();
  return {
    data: value.data.map((entry) => {
      if (!record(entry) || !record(entry.material)) invalid();
      const material = entry.material;
      if (
        typeof material.id !== "string" ||
        typeof material.sku !== "string" ||
        typeof material.name !== "string" ||
        !["CONSUMABLE", "REUSABLE"].includes(String(material.kind)) ||
        !["WORK_SUPPLY", "LINEN"].includes(String(material.purpose))
      )
        invalid();
      const unit = material.unit;
      if (
        !record(unit) ||
        typeof unit.id !== "string" ||
        typeof unit.code !== "string" ||
        !(unit.symbol === null || typeof unit.symbol === "string")
      )
        invalid();
      return {
        ...parseMaterialBalance(entry),
        material: {
          id: material.id,
          sku: material.sku,
          name: material.name,
          kind: material.kind as "CONSUMABLE" | "REUSABLE",
          purpose: material.purpose as "WORK_SUPPLY" | "LINEN",
          unit: { id: unit.id, code: unit.code, symbol: unit.symbol },
        },
      };
    }),
    pagination:
      value.pagination as unknown as HousekeepingMaterialBalanceList["pagination"],
  };
}

export async function listHousekeepingMaterialBalances(
  query: HousekeepingMaterialBalanceListQuery = {},
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== "") params.set(key, String(value));
  return parseMaterialBalanceList(
    await apiRequest<unknown>(
      `/housekeeping/material-balances${params.size ? `?${params}` : ""}`,
    ),
  );
}

export async function listInventoryLocations(): Promise<
  HousekeepingInventoryLocation[]
> {
  const locations: HousekeepingInventoryLocation[] = [];
  for (let page = 1; ; page++) {
    const value = await apiRequest<unknown>(
      `/housekeeping/inventory-locations?page=${page}&limit=100`,
    );
    if (
      !record(value) ||
      !Array.isArray(value.data) ||
      !record(value.pagination) ||
      !Number.isInteger(value.pagination.totalPages)
    )
      invalid();
    locations.push(...value.data.map(parseInventoryLocation));
    if (page >= Number(value.pagination.totalPages)) return locations;
  }
}
