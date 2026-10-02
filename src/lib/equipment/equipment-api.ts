import { ApiRequestError, apiRequest } from "@/lib/api";
import { isMediaImage } from "@/lib/media/types";
import type {
  CreateEquipmentCategoryInput,
  EquipmentCategory,
  EquipmentCategoryList,
  EquipmentCategoryListQuery,
  EquipmentAsset,
  EquipmentAssetCondition,
  EquipmentAssetStatus,
  EquipmentTrackingMode,
  EquipmentType,
  EquipmentTypeInput,
  EquipmentTypeStatus,
  UpdateEquipmentCategoryInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected equipment response.",
  });
}
function parseCategory(value: unknown): EquipmentCategory {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    typeof value.isActive === "boolean" &&
    typeof value.typeCount === "number" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
  if (!valid) invalidResponse();
  return value as unknown as EquipmentCategory;
}
function parseList(value: unknown): EquipmentCategoryList {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination)
  )
    invalidResponse();
  if (
    !["page", "limit", "total", "totalPages"].every(
      (key) =>
        typeof (value.pagination as Record<string, unknown>)[key] === "number",
    )
  )
    invalidResponse();
  return {
    data: value.data.map(parseCategory),
    pagination:
      value.pagination as unknown as EquipmentCategoryList["pagination"],
  };
}

export async function listEquipmentCategories(
  query: EquipmentCategoryListQuery = {},
): Promise<EquipmentCategoryList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.isActive !== undefined)
    params.set("isActive", String(query.isActive));
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseList(await apiRequest<unknown>(`/equipment-categories${suffix}`));
}
export async function getEquipmentCategory(
  id: string,
): Promise<EquipmentCategory> {
  return parseCategory(
    await apiRequest<unknown>(
      `/equipment-categories/${encodeURIComponent(id)}`,
    ),
  );
}
export async function createEquipmentCategory(
  input: CreateEquipmentCategoryInput,
): Promise<EquipmentCategory> {
  return parseCategory(
    await apiRequest<unknown>("/equipment-categories", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}
export async function updateEquipmentCategory(
  id: string,
  input: UpdateEquipmentCategoryInput,
): Promise<EquipmentCategory> {
  return parseCategory(
    await apiRequest<unknown>(
      `/equipment-categories/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
}

export async function deleteEquipmentCategory(id: string): Promise<void> {
  await apiRequest<unknown>(`/equipment-categories/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

function parseType(value: unknown): EquipmentType {
  if (!isRecord(value) || !isRecord(value.category) || !isRecord(value.stock))
    invalidResponse();
  if (!(
    typeof value.id === "string" &&
    typeof value.category.id === "string" &&
    typeof value.category.name === "string" &&
    typeof value.category.isActive === "boolean" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    (value.trackingMode === "INDIVIDUAL" ||
      value.trackingMode === "QUANTITY") &&
    (typeof value.capacity === "number" || value.capacity === null) &&
    typeof value.isRentable === "boolean" &&
    (typeof value.rentalIntervalMinutes === "number" ||
      value.rentalIntervalMinutes === null) &&
    (typeof value.rentalPrice === "string" || value.rentalPrice === null) &&
    (value.pricingMode === "PER_USE" ||
      value.pricingMode === "PER_HOUR" ||
      value.pricingMode === "PER_DAY" ||
      value.pricingMode === "PER_INTERVAL" ||
      value.pricingMode === null) &&
    (value.status === "ACTIVE" || value.status === "INACTIVE") &&
    Array.isArray(value.images) &&
    value.images.every(isMediaImage) &&
    typeof value.stock.total === "number" &&
    typeof value.stock.unavailable === "number" &&
    typeof value.stock.available === "number" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  ))
    invalidResponse();
  return value as unknown as EquipmentType;
}
function parseAsset(value: unknown): EquipmentAsset {
  if (
    !isRecord(value) ||
    !isRecord(value.equipmentType) ||
    !Array.isArray(value.images) ||
    !value.images.every(isMediaImage)
  )
    invalidResponse();
  if (!(
    typeof value.id === "string" &&
    typeof value.equipmentType.id === "string" &&
    typeof value.equipmentType.name === "string" &&
    (value.equipmentType.trackingMode === "INDIVIDUAL" ||
      value.equipmentType.trackingMode === "QUANTITY") &&
    (value.equipmentType.status === "ACTIVE" ||
      value.equipmentType.status === "INACTIVE") &&
    typeof value.code === "string" &&
    ["NEW", "GOOD", "FAIR", "POOR", "DAMAGED"].includes(
      String(value.condition),
    ) &&
    ["AVAILABLE", "MAINTENANCE", "RETIRED"].includes(String(value.status)) &&
    (typeof value.notes === "string" || value.notes === null) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  ))
    invalidResponse();
  return value as unknown as EquipmentAsset;
}
function parsePaged<T>(
  value: unknown,
  parser: (item: unknown) => T,
): { data: T[]; pagination: EquipmentCategoryList["pagination"] } {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination)
  )
    invalidResponse();
  return {
    data: value.data.map(parser),
    pagination:
      value.pagination as unknown as EquipmentCategoryList["pagination"],
  };
}
function queryString(query: Record<string, unknown>): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return params.size ? `?${params}` : "";
}

export async function listEquipmentTypes(
  query: {
    search?: string;
    categoryId?: string;
    trackingMode?: EquipmentTrackingMode;
    status?: EquipmentTypeStatus;
    page?: number;
    limit?: number;
  } = {},
) {
  return parsePaged(
    await apiRequest<unknown>(`/equipment-types${queryString(query)}`),
    parseType,
  );
}
export async function getEquipmentType(id: string) {
  return parseType(
    await apiRequest<unknown>(`/equipment-types/${encodeURIComponent(id)}`),
  );
}
export async function createEquipmentType(input: EquipmentTypeInput) {
  return parseType(
    await apiRequest<unknown>("/equipment-types", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}
export async function updateEquipmentType(
  id: string,
  input: Partial<Omit<EquipmentTypeInput, "trackingMode">> & {
    status?: EquipmentTypeStatus;
  },
) {
  return parseType(
    await apiRequest<unknown>(`/equipment-types/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function deleteEquipmentType(id: string): Promise<void> {
  await apiRequest<unknown>(`/equipment-types/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
export async function updateEquipmentStock(
  id: string,
  input: { totalQuantity: number; unavailableQuantity: number },
) {
  return parseType(
    await apiRequest<unknown>(
      `/equipment-types/${encodeURIComponent(id)}/stock`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
}

export async function listEquipmentAssets(
  query: {
    search?: string;
    equipmentTypeId?: string;
    condition?: EquipmentAssetCondition;
    status?: EquipmentAssetStatus;
    page?: number;
    limit?: number;
  } = {},
) {
  return parsePaged(
    await apiRequest<unknown>(`/equipment-assets${queryString(query)}`),
    parseAsset,
  );
}
export async function getEquipmentAsset(id: string) {
  return parseAsset(
    await apiRequest<unknown>(`/equipment-assets/${encodeURIComponent(id)}`),
  );
}
export async function createEquipmentAsset(input: {
  equipmentTypeId: string;
  code: string;
  condition?: EquipmentAssetCondition;
  status: EquipmentAssetStatus;
  notes?: string | null;
}) {
  return parseAsset(
    await apiRequest<unknown>("/equipment-assets", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}
export async function updateEquipmentAsset(
  id: string,
  input: {
    equipmentTypeId?: string;
    code?: string;
    condition?: EquipmentAssetCondition;
    status?: EquipmentAssetStatus;
    notes?: string | null;
  },
) {
  return parseAsset(
    await apiRequest<unknown>(`/equipment-assets/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}
