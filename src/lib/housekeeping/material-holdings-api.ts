import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  HousekeepingCatalogMaterialSummary,
  HousekeepingMaterialHoldingList,
  HousekeepingMaterialHoldingListItem,
  HousekeepingMaterialHoldingListQuery,
  HousekeepingMaterialLocation,
  HousekeepingPagination,
  HousekeepingTaskPriority,
  HousekeepingTaskSource,
  HousekeepingTaskStatus,
  HousekeepingTaskTypeSummary,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected material holding response.",
  });
}

function parseUnit(value: unknown) {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string" ||
    (typeof value.symbol !== "string" && value.symbol !== null)
  )
    invalidResponse();
  return {
    id: value.id,
    code: value.code,
    symbol: value.symbol,
  };
}

function parseMaterial(value: unknown): HousekeepingCatalogMaterialSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sku !== "string" ||
    typeof value.name !== "string" ||
    !["CONSUMABLE", "REUSABLE"].includes(String(value.kind))
  )
    invalidResponse();
  return {
    id: value.id,
    sku: value.sku,
    name: value.name,
    kind: value.kind as HousekeepingCatalogMaterialSummary["kind"],
    unit: parseUnit(value.unit),
  };
}

function parseTaskType(value: unknown): HousekeepingTaskTypeSummary | null {
  if (value === null) return null;
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string" ||
    typeof value.name !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingTaskTypeSummary;
}

function parseHolding(value: unknown): HousekeepingMaterialHoldingListItem {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.originMovementId !== "string" ||
    typeof value.quantity !== "string" ||
    !["ROOM", "LAUNDRY", "MAINTENANCE", "GENERAL_USE"].includes(
      String(value.location),
    ) ||
    !(
      value.accommodationUnitId === null ||
      typeof value.accommodationUnitId === "string"
    ) ||
    !(
      value.accommodationUnit === null ||
      (isRecord(value.accommodationUnit) &&
        typeof value.accommodationUnit.id === "string" &&
        typeof value.accommodationUnit.code === "string" &&
        typeof value.accommodationUnit.name === "string")
    ) ||
    !(
      value.housekeepingTaskId === null ||
      typeof value.housekeepingTaskId === "string"
    )
  )
    invalidResponse();

  const task = value.housekeepingTask;
  if (!(
    task === null ||
    (isRecord(task) &&
      typeof task.id === "string" &&
      ["CHECKOUT", "MANUAL"].includes(String(task.source)) &&
      ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(
        String(task.status),
      ) &&
      ["LOW", "NORMAL", "HIGH", "URGENT"].includes(String(task.priority)))
  ))
    invalidResponse();

  return {
    id: value.id,
    originMovementId: value.originMovementId,
    material: parseMaterial(value.material),
    quantity: value.quantity,
    location: value.location as HousekeepingMaterialLocation,
    accommodationUnitId: value.accommodationUnitId,
    accommodationUnit:
      value.accommodationUnit as HousekeepingMaterialHoldingListItem["accommodationUnit"],
    housekeepingTaskId: value.housekeepingTaskId as string | null,
    housekeepingTask:
      task === null
        ? null
        : {
            id: task.id as string,
            source: task.source as HousekeepingTaskSource,
            status: task.status as HousekeepingTaskStatus,
            priority: task.priority as HousekeepingTaskPriority,
            taskType: parseTaskType(task.taskType),
          },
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

export function parseHousekeepingMaterialHoldingList(
  value: unknown,
): HousekeepingMaterialHoldingList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseHolding),
    pagination: parsePagination(value.pagination),
  };
}

export async function listHousekeepingMaterialHoldings(
  query: HousekeepingMaterialHoldingListQuery = {},
): Promise<HousekeepingMaterialHoldingList> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseHousekeepingMaterialHoldingList(
    await apiRequest<unknown>(`/housekeeping/material-holdings${suffix}`),
  );
}
