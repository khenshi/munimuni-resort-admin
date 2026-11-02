import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  CreateHousekeepingMaterialUnitInput,
  HousekeepingMaterialUnit,
  HousekeepingMaterialUnitSummary,
  HousekeepingMaterialUnitList,
  HousekeepingMaterialUnitListQuery,
  HousekeepingPagination,
  UpdateHousekeepingMaterialUnitInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message:
      "The server returned an unexpected housekeeping material response.",
  });
}

export function parseHousekeepingMaterialUnitSummary(
  value: unknown,
): HousekeepingMaterialUnitSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string" ||
    (typeof value.symbol !== "string" && value.symbol !== null) ||
    typeof value.isActive !== "boolean"
  )
    invalidResponse();
  return value as unknown as HousekeepingMaterialUnitSummary;
}

export function parseHousekeepingMaterialUnit(
  value: unknown,
): HousekeepingMaterialUnit {
  const summary = parseHousekeepingMaterialUnitSummary(value);
  if (
    !isRecord(value) ||
    (value.createdAt !== undefined && typeof value.createdAt !== "string") ||
    (value.updatedAt !== undefined && typeof value.updatedAt !== "string")
  )
    invalidResponse();
  return {
    ...summary,
    ...(typeof value.createdAt === "string"
      ? { createdAt: value.createdAt }
      : {}),
    ...(typeof value.updatedAt === "string"
      ? { updatedAt: value.updatedAt }
      : {}),
  };
}

export function parseHousekeepingMaterialUnitList(
  value: unknown,
): HousekeepingMaterialUnitList {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination)
  )
    invalidResponse();
  const pagination = value.pagination;
  if (
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof pagination[key] === "number",
    )
  )
    invalidResponse();
  return {
    data: value.data.map(parseHousekeepingMaterialUnit),
    pagination: pagination as unknown as HousekeepingPagination,
  };
}

export async function listHousekeepingMaterialUnits(
  query: HousekeepingMaterialUnitListQuery = {},
): Promise<HousekeepingMaterialUnitList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.isActive !== undefined)
    params.set("isActive", String(query.isActive));
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseHousekeepingMaterialUnitList(
    await apiRequest<unknown>(`/housekeeping/material-units${suffix}`),
  );
}

export async function getHousekeepingMaterialUnit(
  id: string,
): Promise<HousekeepingMaterialUnit> {
  return parseHousekeepingMaterialUnit(
    await apiRequest<unknown>(
      `/housekeeping/material-units/${encodeURIComponent(id)}`,
    ),
  );
}

export async function createHousekeepingMaterialUnit(
  input: CreateHousekeepingMaterialUnitInput,
): Promise<HousekeepingMaterialUnit> {
  return parseHousekeepingMaterialUnit(
    await apiRequest<unknown>("/housekeeping/material-units", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateHousekeepingMaterialUnit(
  id: string,
  input: UpdateHousekeepingMaterialUnitInput,
): Promise<HousekeepingMaterialUnit> {
  return parseHousekeepingMaterialUnit(
    await apiRequest<unknown>(
      `/housekeeping/material-units/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    ),
  );
}
