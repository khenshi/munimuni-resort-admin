import { ApiRequestError, apiRequest } from "@/lib/api";
import { isMediaImage } from "@/lib/media/types";
import type {
  PackagePricingMode,
  PackageType,
  PublicAccommodationType,
  PublicAmenity,
  PublicPackage,
  PublicPackageAvailability,
  PublicPackageList,
  PublicPackageRequirement,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected catalog response.",
  });
}

function isPackageType(value: unknown): value is PackageType {
  return value === "DAY_TOUR" || value === "OVERNIGHT";
}

function isPricingMode(value: unknown): value is PackagePricingMode {
  return value === "PER_PERSON" || value === "FIXED";
}

function parseAmenity(value: unknown): PublicAmenity {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    typeof value.isActive === "boolean";
  if (!valid) invalidResponse();
  return {
    id: value.id as string,
    name: value.name as string,
    description: value.description as string | null,
    isActive: value.isActive as boolean,
  };
}

function parseAccommodation(value: unknown): PublicAccommodationType {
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
    typeof value.activeUnitCount === "number";
  if (!valid) invalidResponse();
  return {
    id: value.id as string,
    name: value.name as string,
    description: value.description as string | null,
    maxGuests: value.maxGuests as number,
    amenities: value.amenities.map(parseAmenity),
    activeUnitCount: value.activeUnitCount as number,
    images: value.images,
  };
}

function parseRequirement(value: unknown): PublicPackageRequirement {
  if (!isRecord(value) || !isRecord(value.accommodationType)) invalidResponse();
  const accommodationType = value.accommodationType;
  const valid =
    typeof accommodationType.id === "string" &&
    typeof accommodationType.name === "string" &&
    typeof accommodationType.maxGuests === "number" &&
    Array.isArray(accommodationType.images) &&
    accommodationType.images.every(isMediaImage) &&
    typeof value.quantity === "number";
  if (!valid) invalidResponse();
  return {
    accommodationType: {
      id: accommodationType.id as string,
      name: accommodationType.name as string,
      maxGuests: accommodationType.maxGuests as number,
      images:
        accommodationType.images as PublicPackageRequirement["accommodationType"]["images"],
    },
    quantity: value.quantity as number,
  };
}

function parsePackage(value: unknown): PublicPackage {
  if (
    !isRecord(value) ||
    !Array.isArray(value.requirements) ||
    !Array.isArray(value.inclusions) ||
    !Array.isArray(value.images) ||
    !value.images.every(isMediaImage)
  ) {
    invalidResponse();
  }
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
    value.inclusions.every((item) => typeof item === "string");
  if (!valid) invalidResponse();
  return {
    id: value.id as string,
    name: value.name as string,
    slug: value.slug as string,
    shortDescription: value.shortDescription as string | null,
    description: value.description as string | null,
    type: value.type as PackageType,
    pricingMode: value.pricingMode as PackagePricingMode,
    basePrice: value.basePrice as string | null,
    weekdayPricePerGuest: value.weekdayPricePerGuest as string | null,
    weekendPricePerGuest: value.weekendPricePerGuest as string | null,
    includedGuests: value.includedGuests as number | null,
    maxGuests: value.maxGuests as number | null,
    requirements: value.requirements.map(parseRequirement),
    inclusions: value.inclusions as string[],
    images: value.images,
  };
}

export async function listPublicAccommodations(): Promise<
  PublicAccommodationType[]
> {
  const response = await apiRequest<unknown>("/public/accommodation-types", {
    authenticated: false,
    retryOnUnauthorized: false,
  });
  if (!isRecord(response) || !Array.isArray(response.data)) invalidResponse();
  return response.data.map(parseAccommodation);
}

export async function listPublicPackages({
  type,
  page = 1,
  limit = 20,
}: {
  type?: PackageType;
  page?: number;
  limit?: number;
}): Promise<PublicPackageList> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (type) params.set("type", type);
  const response = await apiRequest<unknown>(`/public/packages?${params}`, {
    authenticated: false,
    retryOnUnauthorized: false,
  });
  if (
    !isRecord(response) ||
    !Array.isArray(response.data) ||
    !isRecord(response.pagination)
  ) {
    invalidResponse();
  }
  const pagination = response.pagination;
  const validPagination = ["page", "limit", "total", "totalPages"].every(
    (key) => typeof pagination[key] === "number",
  );
  if (!validPagination) invalidResponse();
  return {
    data: response.data.map(parsePackage),
    pagination: pagination as PublicPackageList["pagination"],
  };
}

export async function getPublicPackage(slug: string): Promise<PublicPackage> {
  return parsePackage(
    await apiRequest<unknown>(`/public/packages/${encodeURIComponent(slug)}`, {
      authenticated: false,
      retryOnUnauthorized: false,
    }),
  );
}

export async function getPublicPackageAvailability(
  slug: string,
  date: string,
): Promise<PublicPackageAvailability> {
  const response = await apiRequest<unknown>(
    `/public/packages/${encodeURIComponent(slug)}/availability?date=${encodeURIComponent(date)}`,
    {
      authenticated: false,
      retryOnUnauthorized: false,
    },
  );
  if (!isRecord(response)) invalidResponse();
  if (
    typeof response.date !== "string" ||
    typeof response.remainingCapacity !== "number" ||
    !Number.isInteger(response.remainingCapacity) ||
    response.remainingCapacity < 0
  ) {
    invalidResponse();
  }
  return {
    date: response.date as string,
    remainingCapacity: response.remainingCapacity as number,
  };
}

export function formatPackagePrice(
  amount: string | null,
  pricingMode: PackagePricingMode,
): string {
  if (amount === null) return "Price unavailable";
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount);
  if (!match) return `₱${amount}`;
  const whole = match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = (match[2] ?? "").padEnd(2, "0").slice(0, 2);
  const suffix = pricingMode === "PER_PERSON" ? " per person" : " per package";
  return `₱${whole}.${fraction}${suffix}`;
}

export function formatPackagePricing(
  item: Pick<
    PublicPackage,
    | "pricingMode"
    | "basePrice"
    | "weekdayPricePerGuest"
    | "weekendPricePerGuest"
  >,
): string {
  if (item.pricingMode === "FIXED")
    return formatPackagePrice(item.basePrice, item.pricingMode);
  return `${formatPackagePrice(item.weekdayPricePerGuest, "PER_PERSON")} weekday · ${formatPackagePrice(item.weekendPricePerGuest, "PER_PERSON")} weekend`;
}
