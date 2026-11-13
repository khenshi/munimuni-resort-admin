import { ApiRequestError, apiRequest } from "@/lib/api";
import { parseMaterialBalance } from "./material-balances-api";
import { parseHousekeepingMaterialUnitSummary } from "./material-units-api";
import type {
  CreateHousekeepingMaterialInput,
  HousekeepingMaterial,
  HousekeepingMaterialKind,
  HousekeepingMaterialPurpose,
  HousekeepingMaterialList,
  HousekeepingMaterialListQuery,
  HousekeepingMaterialStatus,
  HousekeepingMaterialStockState,
  HousekeepingPagination,
  UpdateHousekeepingMaterialInput,
} from "./types";

const kinds: HousekeepingMaterialKind[] = ["CONSUMABLE", "REUSABLE"];
const purposes: HousekeepingMaterialPurpose[] = ["WORK_SUPPLY", "LINEN"];
const statuses: HousekeepingMaterialStatus[] = ["ACTIVE", "INACTIVE"];
const stockStates: HousekeepingMaterialStockState[] = [
  "IN_STOCK",
  "LOW_STOCK",
  "OUT_OF_STOCK",
];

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

function isQuantity(value: unknown, positive = false): value is string {
  return (
    typeof value === "string" &&
    /^\d{1,20}(?:\.\d{1,3})?$/.test(value) &&
    (!positive || Number(value) > 0)
  );
}

export function parseHousekeepingMaterial(
  value: unknown,
): HousekeepingMaterial {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sku !== "string" ||
    typeof value.name !== "string" ||
    (typeof value.description !== "string" && value.description !== null) ||
    !kinds.includes(value.kind as HousekeepingMaterialKind) ||
    !purposes.includes(value.purpose as HousekeepingMaterialPurpose) ||
    !isQuantity(value.lowStockThreshold) ||
    !isQuantity(value.onHandQuantity) ||
    !isQuantity(value.inUseQuantity) ||
    !Array.isArray(value.balances) ||
    !value.balances.every((balance) => {
      parseMaterialBalance(balance);
      return true;
    }) ||
    !stockStates.includes(value.stockState as HousekeepingMaterialStockState) ||
    !statuses.includes(value.status as HousekeepingMaterialStatus) ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  )
    invalidResponse();

  return {
    ...(value as unknown as HousekeepingMaterial),
    unit: parseHousekeepingMaterialUnitSummary(value.unit),
    balances: value.balances.map(parseMaterialBalance),
  };
}

export function parseHousekeepingMaterialList(
  value: unknown,
): HousekeepingMaterialList {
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
    data: value.data.map(parseHousekeepingMaterial),
    pagination: pagination as unknown as HousekeepingPagination,
  };
}

function materialPath(id: string): string {
  return `/housekeeping/materials/${encodeURIComponent(id)}`;
}

export async function listHousekeepingMaterials(
  query: HousekeepingMaterialListQuery = {},
): Promise<HousekeepingMaterialList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.kind) params.set("kind", query.kind);
  if (query.purpose) params.set("purpose", query.purpose);
  if (query.status) params.set("status", query.status);
  if (query.stockState) params.set("stockState", query.stockState);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseHousekeepingMaterialList(
    await apiRequest<unknown>(`/housekeeping/materials${suffix}`),
  );
}

export async function getHousekeepingMaterial(
  id: string,
): Promise<HousekeepingMaterial> {
  return parseHousekeepingMaterial(await apiRequest<unknown>(materialPath(id)));
}

export async function createHousekeepingMaterial(
  input: CreateHousekeepingMaterialInput,
): Promise<HousekeepingMaterial> {
  return parseHousekeepingMaterial(
    await apiRequest<unknown>("/housekeeping/materials", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateHousekeepingMaterial(
  id: string,
  input: UpdateHousekeepingMaterialInput,
): Promise<HousekeepingMaterial> {
  return parseHousekeepingMaterial(
    await apiRequest<unknown>(materialPath(id), {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}
