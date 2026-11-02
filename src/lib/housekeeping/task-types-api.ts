import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  CreateHousekeepingTaskTypeInput,
  HousekeepingMaterialUnitReference,
  HousekeepingPagination,
  HousekeepingRoomMaterial,
  HousekeepingTaskPriority,
  HousekeepingTaskType,
  HousekeepingTaskTypeList,
  HousekeepingTaskTypeListQuery,
  HousekeepingTaskTypeMaterial,
  HousekeepingTaskTypeSummary,
  ReplaceHousekeepingMaterialsInput,
  UpdateHousekeepingTaskTypeInput,
} from "./types";

const priorities: HousekeepingTaskPriority[] = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected housekeeping response.",
  });
}

export function parseHousekeepingTaskTypeSummary(
  value: unknown,
): HousekeepingTaskTypeSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string" ||
    typeof value.name !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingTaskTypeSummary;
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

function parseCatalogUnit(value: unknown): HousekeepingMaterialUnitReference {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string" ||
    !isNullableString(value.symbol)
  )
    invalidResponse();
  return value as unknown as HousekeepingMaterialUnitReference;
}

function parseTaskTypeMaterial(value: unknown): HousekeepingTaskTypeMaterial {
  if (
    !isRecord(value) ||
    !isRecord(value.material) ||
    typeof value.material.id !== "string" ||
    typeof value.material.sku !== "string" ||
    typeof value.material.name !== "string" ||
    !["CONSUMABLE", "REUSABLE"].includes(value.material.kind as string) ||
    typeof value.quantity !== "string" ||
    !/^\d{1,11}(?:\.\d{1,3})?$/.test(value.quantity) ||
    !/[1-9]/.test(value.quantity)
  )
    invalidResponse();
  return {
    ...(value as unknown as HousekeepingTaskTypeMaterial),
    material: {
      ...(value.material as unknown as HousekeepingTaskTypeMaterial["material"]),
      unit: parseCatalogUnit(value.material.unit),
    },
  };
}

export function parseHousekeepingTaskType(
  value: unknown,
): HousekeepingTaskType {
  const summary = parseHousekeepingTaskTypeSummary(value);
  if (
    !isRecord(value) ||
    !isNullableString(value.description) ||
    !priorities.includes(value.defaultPriority as HousekeepingTaskPriority) ||
    typeof value.includeRoomMaterials !== "boolean" ||
    typeof value.isActive !== "boolean" ||
    typeof value.isSystem !== "boolean" ||
    !Array.isArray(value.materials) ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  )
    invalidResponse();
  return {
    ...(value as unknown as HousekeepingTaskType),
    ...summary,
    materials: value.materials.map(parseTaskTypeMaterial),
  };
}

export function parseHousekeepingTaskTypeList(
  value: unknown,
): HousekeepingTaskTypeList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseHousekeepingTaskType),
    pagination: parsePagination(value.pagination),
  };
}

function taskTypePath(id: string, suffix = ""): string {
  return `/housekeeping/task-types/${encodeURIComponent(id)}${suffix}`;
}

export async function listHousekeepingTaskTypes(
  query: HousekeepingTaskTypeListQuery = {},
): Promise<HousekeepingTaskTypeList> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value));
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseHousekeepingTaskTypeList(
    await apiRequest<unknown>(`/housekeeping/task-types${suffix}`),
  );
}

export async function getHousekeepingTaskType(
  id: string,
): Promise<HousekeepingTaskType> {
  return parseHousekeepingTaskType(await apiRequest<unknown>(taskTypePath(id)));
}

export async function createHousekeepingTaskType(
  input: CreateHousekeepingTaskTypeInput,
): Promise<HousekeepingTaskType> {
  return parseHousekeepingTaskType(
    await apiRequest<unknown>("/housekeeping/task-types", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateHousekeepingTaskType(
  id: string,
  input: UpdateHousekeepingTaskTypeInput,
): Promise<HousekeepingTaskType> {
  return parseHousekeepingTaskType(
    await apiRequest<unknown>(taskTypePath(id), {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function replaceHousekeepingTaskTypeMaterials(
  id: string,
  input: ReplaceHousekeepingMaterialsInput,
): Promise<HousekeepingTaskType> {
  return parseHousekeepingTaskType(
    await apiRequest<unknown>(taskTypePath(id, "/materials"), {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  );
}

export function parseHousekeepingRoomMaterial(
  value: unknown,
): HousekeepingRoomMaterial {
  const requirement = parseTaskTypeMaterial(value);
  if (!isRecord(value)) invalidResponse();
  return {
    ...requirement,
    unit: value.unit === null ? null : parseCatalogUnit(value.unit),
  };
}
