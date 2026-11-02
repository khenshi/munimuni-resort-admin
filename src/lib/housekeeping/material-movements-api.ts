import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  CreateHousekeepingMaterialMovementInput,
  HousekeepingMaterialLocation,
  HousekeepingMaterialMovement,
  HousekeepingMaterialMovementHoldingSnapshot,
  HousekeepingMaterialMovementLine,
  HousekeepingMaterialMovementList,
  HousekeepingMaterialMovementListQuery,
  HousekeepingMaterialMovementType,
  HousekeepingPagination,
  HousekeepingStaffSummary,
} from "./types";

const movementTypes: HousekeepingMaterialMovementType[] = [
  "STOCK_IN",
  "ISSUE",
  "TRANSFER",
  "RETURN_TO_STOCK",
  "CONSUME",
  "DISPOSE",
  "ADJUSTMENT_IN",
  "ADJUSTMENT_OUT",
];
const locations: HousekeepingMaterialLocation[] = [
  "ROOM",
  "GENERAL_USE",
  "LAUNDRY",
  "MAINTENANCE",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message:
      "The server returned an unexpected housekeeping material movement response.",
  });
}

function nullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function quantity(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,20}(?:\.\d{1,3})?$/.test(value);
}

function parseHoldingSnapshot(
  value: unknown,
): HousekeepingMaterialMovementHoldingSnapshot {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.originMovementId !== "string" ||
    !locations.includes(value.location as HousekeepingMaterialLocation) ||
    (typeof value.accommodationUnitId !== "string" &&
      value.accommodationUnitId !== null) ||
    !nullableString(value.housekeepingTaskId)
  )
    invalidResponse();
  const room = value.accommodationUnit;
  if (
    room !== null &&
    (!isRecord(room) ||
      typeof room.id !== "string" ||
      typeof room.code !== "string" ||
      typeof room.name !== "string")
  )
    invalidResponse();
  return {
    ...(value as unknown as HousekeepingMaterialMovementHoldingSnapshot),
    accommodationUnit:
      room as HousekeepingMaterialMovementHoldingSnapshot["accommodationUnit"],
  };
}

function parseStaff(value: unknown): HousekeepingStaffSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    typeof value.role !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingStaffSummary;
}

function parseLine(value: unknown): HousekeepingMaterialMovementLine {
  if (
    !isRecord(value) ||
    !isRecord(value.material) ||
    typeof value.id !== "string" ||
    typeof value.material.id !== "string" ||
    typeof value.material.sku !== "string" ||
    typeof value.material.name !== "string" ||
    !["CONSUMABLE", "REUSABLE"].includes(String(value.material.kind)) ||
    !isRecord(value.material.unit) ||
    typeof value.material.unit.id !== "string" ||
    typeof value.material.unit.code !== "string" ||
    !nullableString(value.material.unit.symbol) ||
    !quantity(value.quantity) ||
    !quantity(value.beforeQuantity) ||
    !quantity(value.afterQuantity) ||
    !quantity(value.beforeInUseQuantity) ||
    !quantity(value.afterInUseQuantity) ||
    !(
      value.sourceHolding === null ||
      (isRecord(value.sourceHolding) &&
        parseHoldingSnapshot(value.sourceHolding))
    ) ||
    !(
      value.destinationHolding === null ||
      (isRecord(value.destinationHolding) &&
        parseHoldingSnapshot(value.destinationHolding))
    )
  )
    invalidResponse();
  return {
    ...(value as unknown as HousekeepingMaterialMovementLine),
    sourceHolding:
      value.sourceHolding === null
        ? null
        : parseHoldingSnapshot(value.sourceHolding),
    destinationHolding:
      value.destinationHolding === null
        ? null
        : parseHoldingSnapshot(value.destinationHolding),
  };
}

export function parseHousekeepingMaterialMovement(
  value: unknown,
): HousekeepingMaterialMovement {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !movementTypes.includes(value.type as HousekeepingMaterialMovementType) ||
    !nullableString(value.housekeepingTaskId) ||
    !nullableString(value.sourceMovementId) ||
    !nullableString(value.reference) ||
    !nullableString(value.reason) ||
    !Array.isArray(value.lines) ||
    typeof value.createdAt !== "string"
  )
    invalidResponse();
  return {
    ...(value as unknown as HousekeepingMaterialMovement),
    createdBy: parseStaff(value.createdBy),
    lines: value.lines.map(parseLine),
  };
}

function parsePagination(value: unknown): HousekeepingPagination {
  if (
    !isRecord(value) ||
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof value[key] === "number",
    )
  )
    invalidResponse();
  return value as unknown as HousekeepingPagination;
}

export function parseHousekeepingMaterialMovementList(
  value: unknown,
): HousekeepingMaterialMovementList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseHousekeepingMaterialMovement),
    pagination: parsePagination(value.pagination),
  };
}

function movementPath(id = ""): string {
  return `/housekeeping/material-movements${id ? `/${encodeURIComponent(id)}` : ""}`;
}

export async function listHousekeepingMaterialMovements(
  query: HousekeepingMaterialMovementListQuery = {},
): Promise<HousekeepingMaterialMovementList> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseHousekeepingMaterialMovementList(
    await apiRequest<unknown>(`${movementPath()}${suffix}`),
  );
}

export async function getHousekeepingMaterialMovement(
  id: string,
): Promise<HousekeepingMaterialMovement> {
  return parseHousekeepingMaterialMovement(
    await apiRequest<unknown>(movementPath(id)),
  );
}

async function createMovement(
  endpoint:
    | "stock-in"
    | "issue"
    | "transfer"
    | "return"
    | "consume"
    | "dispose"
    | "adjustment",
  input: CreateHousekeepingMaterialMovementInput,
): Promise<HousekeepingMaterialMovement> {
  return parseHousekeepingMaterialMovement(
    await apiRequest<unknown>(`${movementPath()}/${endpoint}`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export function stockInHousekeepingMaterials(
  input: CreateHousekeepingMaterialMovementInput,
) {
  return createMovement("stock-in", input);
}

export function issueHousekeepingMaterials(
  input: CreateHousekeepingMaterialMovementInput,
) {
  return createMovement("issue", input);
}

export function transferHousekeepingMaterials(
  input: CreateHousekeepingMaterialMovementInput,
) {
  return createMovement("transfer", input);
}

export function returnHousekeepingMaterials(
  input: CreateHousekeepingMaterialMovementInput,
) {
  return createMovement("return", input);
}

export function consumeHousekeepingMaterials(
  input: CreateHousekeepingMaterialMovementInput,
) {
  return createMovement("consume", input);
}

export function disposeHousekeepingMaterials(
  input: CreateHousekeepingMaterialMovementInput,
) {
  return createMovement("dispose", input);
}

export function adjustHousekeepingMaterials(
  input: CreateHousekeepingMaterialMovementInput,
) {
  return createMovement("adjustment", input);
}
