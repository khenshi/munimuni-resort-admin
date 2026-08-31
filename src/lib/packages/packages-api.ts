import { ApiRequestError, apiRequest } from "@/lib/api";
import { isMediaImage } from "@/lib/media/types";
import type {
  CreatePackageInput,
  PackageList,
  PackageListQuery,
  PackagePricingMode,
  PackageRequirement,
  PackageStatus,
  PackageType,
  StaffPackage,
  UpdatePackageInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected package response.",
  });
}

function isPackageType(value: unknown): value is PackageType {
  return value === "DAY_TOUR" || value === "OVERNIGHT";
}
function isPricingMode(value: unknown): value is PackagePricingMode {
  return value === "PER_PERSON" || value === "FIXED";
}
function isStatus(value: unknown): value is PackageStatus {
  return value === "DRAFT" || value === "ACTIVE" || value === "INACTIVE";
}

function parseRequirement(value: unknown): PackageRequirement {
  if (!isRecord(value) || !isRecord(value.accommodationType)) invalidResponse();
  const type = value.accommodationType;
  const valid =
    typeof type.id === "string" &&
    typeof type.name === "string" &&
    typeof type.maxGuests === "number" &&
    (type.status === "ACTIVE" || type.status === "INACTIVE") &&
    Array.isArray(type.images) &&
    type.images.every(isMediaImage) &&
    typeof value.quantity === "number";
  if (!valid) invalidResponse();
  return value as unknown as PackageRequirement;
}

function parsePackage(value: unknown): StaffPackage {
  if (
    !isRecord(value) ||
    !Array.isArray(value.requirements) ||
    !Array.isArray(value.inclusions) ||
    !Array.isArray(value.images) ||
    !value.images.every(isMediaImage)
  )
    invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.slug === "string" &&
    (typeof value.shortDescription === "string" ||
      value.shortDescription === null) &&
    (typeof value.description === "string" || value.description === null) &&
    isPackageType(value.type) &&
    isPricingMode(value.pricingMode) &&
    (typeof value.basePrice === "string" || value.basePrice === null) &&
    (typeof value.weekdayPricePerGuest === "string" ||
      value.weekdayPricePerGuest === null) &&
    (typeof value.weekendPricePerGuest === "string" ||
      value.weekendPricePerGuest === null) &&
    (typeof value.includedGuests === "number" ||
      value.includedGuests === null) &&
    (typeof value.maxGuests === "number" || value.maxGuests === null) &&
    isStatus(value.status) &&
    value.inclusions.every((item) => typeof item === "string") &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";
  if (!valid) invalidResponse();
  return {
    ...(value as unknown as Omit<StaffPackage, "requirements">),
    requirements: value.requirements.map(parseRequirement),
  };
}

function parseList(value: unknown): PackageList {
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
    data: value.data.map(parsePackage),
    pagination: pagination as unknown as PackageList["pagination"],
  };
}

export async function listPackages(
  query: PackageListQuery = {},
): Promise<PackageList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.type) params.set("type", query.type);
  if (query.status) params.set("status", query.status);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseList(await apiRequest<unknown>(`/packages${suffix}`));
}

export async function getPackage(id: string): Promise<StaffPackage> {
  return parsePackage(
    await apiRequest<unknown>(`/packages/${encodeURIComponent(id)}`),
  );
}

export async function createPackage(
  input: CreatePackageInput,
): Promise<StaffPackage> {
  return parsePackage(
    await apiRequest<unknown>("/packages", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updatePackage(
  id: string,
  input: UpdatePackageInput,
): Promise<StaffPackage> {
  return parsePackage(
    await apiRequest<unknown>(`/packages/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function deletePackage(id: string): Promise<void> {
  await apiRequest<unknown>(`/packages/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
