import { ApiRequestError, apiRequest } from "@/lib/api";
import { isMediaImage } from "@/lib/media/types";
import type {
  EquipmentAsset,
  EquipmentAssetCondition,
  EquipmentAssetList,
  EquipmentAssetStatus,
  EquipmentPagination,
  EquipmentTrackingMode,
  EquipmentType,
  EquipmentTypeCreateResponse,
  EquipmentTypeList,
  EquipmentTypeInput,
  EquipmentTypeStatus,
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
function isPositiveDecimalString(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^(?=.*[1-9])(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(value)
  );
}
function parseType(value: unknown): EquipmentType {
  if (!isRecord(value) || !isRecord(value.stock)) invalidResponse();
  if (!(
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    (value.trackingMode === "INDIVIDUAL" ||
      value.trackingMode === "QUANTITY") &&
    (typeof value.capacity === "number" || value.capacity === null) &&
    (typeof value.rentalIntervalMinutes === "number" ||
      value.rentalIntervalMinutes === null) &&
    isPositiveDecimalString(value.rentalPrice) &&
    (value.pricingMode === "PER_USE" ||
      value.pricingMode === "PER_HOUR" ||
      value.pricingMode === "PER_DAY" ||
      value.pricingMode === "PER_INTERVAL") &&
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
  const interval = value.rentalIntervalMinutes;
  if (
    (interval !== null &&
      (!Number.isInteger(interval) || interval < 1 || interval > 1440)) ||
    (value.pricingMode === "PER_INTERVAL") === (interval === null)
  )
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
function parseGeneratedAsset(
  value: unknown,
): Pick<EquipmentAsset, "id" | "code"> {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string"
  )
    invalidResponse();
  return { id: value.id, code: value.code };
}
function parseTypeCreateResponse(value: unknown): EquipmentTypeCreateResponse {
  if (!isRecord(value) || !Array.isArray(value.generatedAssets))
    invalidResponse();
  return {
    ...parseType(value),
    generatedAssets: value.generatedAssets.map(parseGeneratedAsset),
  };
}
function parsePaged<T>(
  value: unknown,
  parser: (item: unknown) => T,
): { data: T[]; pagination: EquipmentPagination } {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination)
  )
    invalidResponse();
  return {
    data: value.data.map(parser),
    pagination: value.pagination as unknown as EquipmentPagination,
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
    trackingMode?: EquipmentTrackingMode;
    status?: EquipmentTypeStatus;
    page?: number;
    limit?: number;
  } = {},
) {
  return parsePaged(
    await apiRequest<unknown>(`/equipment-types${queryString(query)}`),
    parseType,
  ) as EquipmentTypeList;
}
export async function getEquipmentType(id: string) {
  return parseType(
    await apiRequest<unknown>(`/equipment-types/${encodeURIComponent(id)}`),
  );
}
export async function createEquipmentType(input: EquipmentTypeInput) {
  return parseTypeCreateResponse(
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
  ) as EquipmentAssetList;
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
