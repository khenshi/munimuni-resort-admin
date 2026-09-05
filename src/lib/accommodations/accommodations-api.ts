import { ApiRequestError, apiRequest } from "@/lib/api";
import { isMediaImage } from "@/lib/media/types";
import type {
  AccommodationType,
  AccommodationTypeList,
  AccommodationTypeListQuery,
  AccommodationUnit,
  AccommodationUnitList,
  AccommodationUnitListQuery,
  Amenity,
  AmenityList,
  AmenityListQuery,
  CreateAmenityInput,
  CreateAccommodationTypeInput,
  CreateAccommodationUnitInput,
  Pagination,
  UpdateAmenityInput,
  UpdateAccommodationTypeInput,
  UpdateAccommodationUnitInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected accommodation response.",
  });
}

function parseAmenity(value: unknown): Amenity {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    typeof value.isActive === "boolean" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
  if (!valid) invalidResponse();
  return value as unknown as Amenity;
}

function parsePagination(value: unknown): Pagination {
  if (!isRecord(value)) invalidResponse();
  const valid = ["page", "limit", "total", "totalPages"].every(
    (key) => typeof value[key] === "number",
  );
  if (!valid) invalidResponse();
  return value as unknown as Pagination;
}

function parseAmenityList(value: unknown): AmenityList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseAmenity),
    pagination: parsePagination(value.pagination),
  };
}

function parseAccommodationType(value: unknown): AccommodationType {
  if (
    !isRecord(value) ||
    !Array.isArray(value.amenities) ||
    !Array.isArray(value.images) ||
    !value.images.every(isMediaImage)
  )
    invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    typeof value.maxGuests === "number" &&
    (value.status === "ACTIVE" || value.status === "INACTIVE") &&
    typeof value.unitCount === "number" &&
    typeof value.activeUnitCount === "number" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
  if (!valid) invalidResponse();
  return {
    ...(value as unknown as Omit<AccommodationType, "amenities">),
    amenities: value.amenities.map(parseAmenity),
  };
}

function parseAccommodationTypeList(value: unknown): AccommodationTypeList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseAccommodationType),
    pagination: parsePagination(value.pagination),
  };
}

function parseAccommodationUnit(value: unknown): AccommodationUnit {
  if (
    !isRecord(value) ||
    !isRecord(value.accommodationType) ||
    !Array.isArray(value.images) ||
    !value.images.every(isMediaImage)
  )
    invalidResponse();
  const type = value.accommodationType;
  const valid =
    typeof value.id === "string" &&
    typeof value.code === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    (value.status === "ACTIVE" ||
      value.status === "INACTIVE" ||
      value.status === "MAINTENANCE") &&
    typeof type.id === "string" &&
    typeof type.name === "string" &&
    typeof type.maxGuests === "number" &&
    (type.status === "ACTIVE" || type.status === "INACTIVE") &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
  if (!valid) invalidResponse();
  return value as unknown as AccommodationUnit;
}

function parseAccommodationUnitList(value: unknown): AccommodationUnitList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseAccommodationUnit),
    pagination: parsePagination(value.pagination),
  };
}

export async function listAmenities(
  query: AmenityListQuery = {},
): Promise<AmenityList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.isActive !== undefined)
    params.set("isActive", String(query.isActive));
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseAmenityList(await apiRequest<unknown>(`/amenities${suffix}`));
}

export async function createAmenity(
  input: CreateAmenityInput,
): Promise<Amenity> {
  return parseAmenity(
    await apiRequest<unknown>("/amenities", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateAmenity(
  id: string,
  input: UpdateAmenityInput,
): Promise<Amenity> {
  return parseAmenity(
    await apiRequest<unknown>(`/amenities/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function listAccommodationTypes(
  query: AccommodationTypeListQuery = {},
): Promise<AccommodationTypeList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseAccommodationTypeList(
    await apiRequest<unknown>(`/accommodation-types${suffix}`),
  );
}

export async function getAccommodationType(
  id: string,
): Promise<AccommodationType> {
  return parseAccommodationType(
    await apiRequest<unknown>(`/accommodation-types/${encodeURIComponent(id)}`),
  );
}

export async function createAccommodationType(
  input: CreateAccommodationTypeInput,
): Promise<AccommodationType> {
  return parseAccommodationType(
    await apiRequest<unknown>("/accommodation-types", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateAccommodationType(
  id: string,
  input: UpdateAccommodationTypeInput,
): Promise<AccommodationType> {
  return parseAccommodationType(
    await apiRequest<unknown>(
      `/accommodation-types/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
}

export async function deleteAccommodationType(id: string): Promise<void> {
  await apiRequest<unknown>(`/accommodation-types/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function listAccommodationUnits(
  query: AccommodationUnitListQuery = {},
): Promise<AccommodationUnitList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.accommodationTypeId)
    params.set("accommodationTypeId", query.accommodationTypeId);
  if (query.status) params.set("status", query.status);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseAccommodationUnitList(
    await apiRequest<unknown>(`/accommodation-units${suffix}`),
  );
}

export async function getAccommodationUnit(
  id: string,
): Promise<AccommodationUnit> {
  return parseAccommodationUnit(
    await apiRequest<unknown>(`/accommodation-units/${encodeURIComponent(id)}`),
  );
}

export async function createAccommodationUnit(
  input: CreateAccommodationUnitInput,
): Promise<AccommodationUnit> {
  return parseAccommodationUnit(
    await apiRequest<unknown>("/accommodation-units", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateAccommodationUnit(
  id: string,
  input: UpdateAccommodationUnitInput,
): Promise<AccommodationUnit> {
  return parseAccommodationUnit(
    await apiRequest<unknown>(
      `/accommodation-units/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
}

export async function deleteAccommodationUnit(id: string): Promise<void> {
  await apiRequest<unknown>(`/accommodation-units/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
