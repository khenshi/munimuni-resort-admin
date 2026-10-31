import { ApiRequestError, apiRequest } from "@/lib/api";
import {
  parseHousekeepingPreviewHolding,
  parseHousekeepingTaskMaterialSummary,
} from "./housekeeping-api";
import type {
  HousekeepingRoomInventory,
  HousekeepingRoomInventoryMaterial,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected room inventory response.",
  });
}

function parseAccommodationUnit(
  value: unknown,
): HousekeepingRoomInventory["accommodationUnit"] {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string" ||
    typeof value.name !== "string" ||
    !["ACTIVE", "INACTIVE", "MAINTENANCE"].includes(String(value.status)) ||
    !isRecord(value.accommodationType) ||
    typeof value.accommodationType.id !== "string" ||
    typeof value.accommodationType.name !== "string"
  )
    invalidResponse();
  return value as HousekeepingRoomInventory["accommodationUnit"];
}

function parseMaterial(value: unknown): HousekeepingRoomInventoryMaterial {
  if (
    !isRecord(value) ||
    typeof value.standardQuantity !== "string" ||
    typeof value.additionQuantity !== "string" ||
    typeof value.targetQuantity !== "string" ||
    typeof value.roomQuantity !== "string" ||
    typeof value.shortage !== "string" ||
    typeof value.excess !== "string" ||
    !Array.isArray(value.holdings)
  )
    invalidResponse();
  return {
    material: parseHousekeepingTaskMaterialSummary(value.material),
    standardQuantity: value.standardQuantity,
    additionQuantity: value.additionQuantity,
    targetQuantity: value.targetQuantity,
    roomQuantity: value.roomQuantity,
    shortage: value.shortage,
    excess: value.excess,
    holdings: value.holdings.map(parseHousekeepingPreviewHolding),
  };
}

export function parseHousekeepingRoomInventory(
  value: unknown,
): HousekeepingRoomInventory {
  if (!isRecord(value) || !Array.isArray(value.materials)) invalidResponse();
  return {
    accommodationUnit: parseAccommodationUnit(value.accommodationUnit),
    materials: value.materials.map(parseMaterial),
  };
}

export async function getHousekeepingRoomInventory(
  accommodationUnitId: string,
): Promise<HousekeepingRoomInventory> {
  return parseHousekeepingRoomInventory(
    await apiRequest<unknown>(
      `/housekeeping/rooms/${encodeURIComponent(accommodationUnitId)}/inventory`,
    ),
  );
}
