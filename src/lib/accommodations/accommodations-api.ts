import {
  getValidationErrorMessage,
  ApiRequestError,
  apiRequest,
} from "@/lib/api";
import { isMediaImage, type MediaImage } from "@/lib/media/types";
import type {
  AccommodationType,
  AccommodationTypeList,
  AccommodationTypeListQuery,
  AccommodationTypeMutationResponse,
  AccommodationUnitHousekeepingTask,
  AccommodationUnitBooking,
  AccommodationUnit,
  AccommodationUnitList,
  AccommodationUnitListQuery,
  Amenity,
  AmenityList,
  AmenityListQuery,
  CreateAmenityInput,
  CreateAccommodationTypeInput,
  CreateAccommodationUnitInput,
  GeneratedAccommodationUnit,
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
    Number.isInteger(value.unitCount) &&
    (value.unitCount as number) >= 0 &&
    Number.isInteger(value.activeUnitCount) &&
    (value.activeUnitCount as number) >= 0 &&
    (value.activeUnitCount as number) <= (value.unitCount as number) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
  if (!valid) invalidResponse();
  return {
    id: value.id as string,
    name: value.name as string,
    description: value.description as string | null,
    maxGuests: value.maxGuests as number,
    status: value.status as AccommodationType["status"],
    amenities: value.amenities.map(parseAmenity),
    unitCount: value.unitCount as number,
    activeUnitCount: value.activeUnitCount as number,
    images: value.images as MediaImage[],
    createdAt: value.createdAt as string,
    updatedAt: value.updatedAt as string,
  };
}

function parseGeneratedAccommodationUnit(
  value: unknown,
): GeneratedAccommodationUnit {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.code === "string" &&
    typeof value.name === "string" &&
    (value.status === "ACTIVE" ||
      value.status === "INACTIVE" ||
      value.status === "MAINTENANCE");
  if (!valid) invalidResponse();
  return {
    id: value.id as string,
    code: value.code as string,
    name: value.name as string,
    status: value.status as GeneratedAccommodationUnit["status"],
  };
}

function parseAccommodationTypeMutationResponse(
  value: unknown,
): AccommodationTypeMutationResponse {
  if (!isRecord(value) || !Array.isArray(value.generatedUnits))
    invalidResponse();
  return {
    ...parseAccommodationType(value),
    generatedUnits: value.generatedUnits.map(parseGeneratedAccommodationUnit),
  };
}

export function getAccommodationValidationFieldErrors(
  error: unknown,
): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .map((issue) => {
        const path = issue.path.map(String).join(".");
        if (
          path === "unitGeneration.count" ||
          path === "unitProvisioning.targetCount"
        ) {
          return [
            "physicalUnitCount",
            getValidationErrorMessage(issue),
          ] as const;
        }
        if (
          path === "unitGeneration.codePrefix" ||
          path === "unitProvisioning.codePrefix"
        ) {
          return ["unitCodePrefix", getValidationErrorMessage(issue)] as const;
        }
        return typeof issue.path[0] === "string"
          ? ([String(issue.path[0]), getValidationErrorMessage(issue)] as const)
          : null;
      })
      .filter((entry): entry is readonly [string, string] => entry !== null),
  );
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
  const housekeepingTask = value.housekeepingTask;
  const validHousekeepingTask =
    housekeepingTask === null ||
    (isRecord(housekeepingTask) &&
      typeof housekeepingTask.id === "string" &&
      (housekeepingTask.source === "CHECKOUT" ||
        housekeepingTask.source === "MANUAL") &&
      (housekeepingTask.status === "PENDING" ||
        housekeepingTask.status === "IN_PROGRESS") &&
      ["LOW", "NORMAL", "HIGH", "URGENT"].includes(
        String(housekeepingTask.priority),
      ) &&
      (typeof housekeepingTask.reservationId === "string" ||
        housekeepingTask.reservationId === null) &&
      (typeof housekeepingTask.assignedToStaffId === "string" ||
        housekeepingTask.assignedToStaffId === null) &&
      typeof housekeepingTask.createdAt === "string");
  const valid =
    typeof value.id === "string" &&
    typeof value.code === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    (value.status === "ACTIVE" ||
      value.status === "INACTIVE" ||
      value.status === "MAINTENANCE") &&
    ["CLEAN", "DIRTY", "CLEANING"].includes(String(value.housekeepingStatus)) &&
    validHousekeepingTask &&
    typeof type.id === "string" &&
    typeof type.name === "string" &&
    typeof type.maxGuests === "number" &&
    (type.status === "ACTIVE" || type.status === "INACTIVE") &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
  if (!valid) invalidResponse();
  return {
    ...value,
    housekeepingStatus:
      value.housekeepingStatus as AccommodationUnit["housekeepingStatus"],
    housekeepingTask:
      housekeepingTask as AccommodationUnitHousekeepingTask | null,
  } as AccommodationUnit;
}

function parseAccommodationUnitList(value: unknown): AccommodationUnitList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseAccommodationUnit),
    pagination: parsePagination(value.pagination),
  };
}

function parseAccommodationUnitBooking(
  value: unknown,
): AccommodationUnitBooking {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.bookingReference === "string" &&
    (value.status === "CONFIRMED" || value.status === "CHECKED_IN") &&
    typeof value.packageName === "string" &&
    typeof value.guestName === "string" &&
    typeof value.guestCount === "number" &&
    Number.isInteger(value.guestCount) &&
    value.guestCount > 0 &&
    typeof value.startDate === "string" &&
    typeof value.endDate === "string";
  if (!valid) invalidResponse();
  return value as unknown as AccommodationUnitBooking;
}

function parseAccommodationUnitBookings(
  value: unknown,
): AccommodationUnitBooking[] {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return value.data.map(parseAccommodationUnitBooking);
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
): Promise<AccommodationTypeMutationResponse> {
  return parseAccommodationTypeMutationResponse(
    await apiRequest<unknown>("/accommodation-types", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateAccommodationType(
  id: string,
  input: UpdateAccommodationTypeInput,
): Promise<AccommodationTypeMutationResponse> {
  return parseAccommodationTypeMutationResponse(
    await apiRequest<unknown>(
      `/accommodation-types/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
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

export async function getAccommodationUnitBookings(
  id: string,
): Promise<AccommodationUnitBooking[]> {
  return parseAccommodationUnitBookings(
    await apiRequest<unknown>(
      `/accommodation-units/${encodeURIComponent(id)}/bookings`,
    ),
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
