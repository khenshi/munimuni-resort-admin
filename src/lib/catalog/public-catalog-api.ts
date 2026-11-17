import { hasValidVoucherPricing } from "@/lib/pricing/voucher-evidence";
import { ApiRequestError, apiRequest } from "@/lib/api";
import { isBookingExtraSnapshot } from "@/lib/booking-extras";
import { isPricingBreakdown } from "@/lib/pricing/pricing-breakdown";
import { isMediaImage } from "@/lib/media/types";
import type {
  PackagePricingMode,
  PackageType,
  PackageAvailability,
  PackageUnavailableReason,
  PublicAccommodationType,
  PublicAmenity,
  PublicPackage,
  PublicPackageList,
  PublicPackageRequirement,
  PublicReservationQuote,
  PublicReservationQuoteInput,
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
    typeof value.basePrice === "string" &&
    (typeof value.additionalGuestPrice === "string" ||
      value.additionalGuestPrice === null ||
      value.additionalGuestPrice === undefined) &&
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
    basePrice: value.basePrice as string,
    additionalGuestPrice: value.additionalGuestPrice as
      string | null | undefined,
    includedGuests: value.includedGuests as number | null,
    maxGuests: value.maxGuests as number | null,
    requirements: value.requirements.map(parseRequirement),
    inclusions: value.inclusions as string[],
    images: value.images,
  };
}

const unavailableReasons: PackageUnavailableReason[] = [
  "GUEST_LIMIT_EXCEEDED",
  "DAY_TOUR_CAPACITY_EXCEEDED",
  "ACCOMMODATION_UNAVAILABLE",
  "BOOKING_DATE_BLOCKED",
];

function isUnavailableReason(
  value: unknown,
): value is PackageUnavailableReason {
  return unavailableReasons.includes(value as PackageUnavailableReason);
}

function parseCapacity(value: unknown) {
  if (
    !isRecord(value) ||
    typeof value.accommodationTypeId !== "string" ||
    typeof value.accommodationTypeName !== "string" ||
    typeof value.requiredUnits !== "number" ||
    typeof value.activeUnits !== "number" ||
    typeof value.reservedUnits !== "number" ||
    typeof value.availableUnits !== "number"
  )
    invalidResponse();
  return value;
}

function parseAvailabilityFields(value: Record<string, unknown>) {
  const bookingDateBlock =
    value.bookingDateBlock === undefined || value.bookingDateBlock === null
      ? null
      : isRecord(value.bookingDateBlock) &&
          typeof value.bookingDateBlock.startDate === "string" &&
          typeof value.bookingDateBlock.endDate === "string"
        ? {
            startDate: value.bookingDateBlock.startDate,
            endDate: value.bookingDateBlock.endDate,
          }
        : invalidResponse();
  if (
    typeof value.available !== "boolean" ||
    !Array.isArray(value.unavailableReasons) ||
    !value.unavailableReasons.every(isUnavailableReason) ||
    !Array.isArray(value.accommodationCapacity) ||
    !value.accommodationCapacity.every((item) => {
      try {
        parseCapacity(item);
        return true;
      } catch {
        return false;
      }
    }) ||
    !(
      value.dayTourCapacity === null ||
      (isRecord(value.dayTourCapacity) &&
        typeof value.dayTourCapacity.limit === "number" &&
        typeof value.dayTourCapacity.reserved === "number" &&
        typeof value.dayTourCapacity.remaining === "number")
    )
  )
    invalidResponse();
  return {
    available: value.available,
    unavailableReasons: value.unavailableReasons,
    bookingDateBlock,
    dayTourCapacity: value.dayTourCapacity,
    accommodationCapacity: value.accommodationCapacity,
  } as PublicReservationQuote["availability"];
}

function parseAvailability(value: unknown): PackageAvailability {
  if (
    !isRecord(value) ||
    !isRecord(value.package) ||
    typeof value.package.id !== "string" ||
    typeof value.package.slug !== "string" ||
    !isPackageType(value.package.type) ||
    typeof value.startDate !== "string" ||
    typeof value.endDate !== "string" ||
    typeof value.requestedGuests !== "number"
  )
    invalidResponse();
  return {
    package: value.package as PackageAvailability["package"],
    startDate: value.startDate,
    endDate: value.endDate,
    requestedGuests: value.requestedGuests,
    ...parseAvailabilityFields(value),
  };
}

function parseQuote(value: unknown): PublicReservationQuote {
  if (
    !isRecord(value) ||
    !isRecord(value.package) ||
    !isRecord(value.stay) ||
    !isRecord(value.availability) ||
    !isRecord(value.pricing) ||
    !hasValidVoucherPricing(value.pricing) ||
    !isRecord(value.schedule) ||
    !isRecord(value.payment) ||
    typeof value.package.id !== "string" ||
    typeof value.package.name !== "string" ||
    !isPackageType(value.package.type) ||
    !isPricingMode(value.package.pricingMode) ||
    !(
      typeof value.package.additionalGuestPrice === "string" ||
      value.package.additionalGuestPrice === null ||
      value.package.additionalGuestPrice === undefined
    ) ||
    typeof value.stay.startDate !== "string" ||
    typeof value.stay.endDate !== "string" ||
    typeof value.stay.guestCount !== "number" ||
    typeof value.stay.numberOfNights !== "number" ||
    !(
      typeof value.pricing.basePricePerNight === "string" ||
      value.pricing.basePricePerNight === null
    ) ||
    !(
      value.pricing.breakdown === undefined ||
      isPricingBreakdown(value.pricing.breakdown)
    ) ||
    typeof value.pricing.chargedEntranceGuestCount !== "number" ||
    (value.pricing.chargedAdditionalGuestCount !== undefined &&
      typeof value.pricing.chargedAdditionalGuestCount !== "number") ||
    typeof value.pricing.packageSubtotal !== "string" ||
    typeof value.pricing.entranceSubtotal !== "string" ||
    (value.pricing.additionalGuestSubtotal !== undefined &&
      typeof value.pricing.additionalGuestSubtotal !== "string") ||
    typeof value.pricing.extrasSubtotal !== "string" ||
    typeof value.pricing.totalAmount !== "string" ||
    !Array.isArray(value.extras) ||
    !value.extras.every(isBookingExtraSnapshot) ||
    typeof value.schedule.checkInTime !== "string" ||
    typeof value.schedule.checkOutTime !== "string" ||
    value.schedule.timezone !== "Asia/Manila" ||
    typeof value.schedule.scheduledCheckInAt !== "string" ||
    typeof value.schedule.scheduledCheckOutAt !== "string" ||
    typeof value.payment.fullPaymentRequired !== "boolean" ||
    !(
      value.payment.downpaymentPercentage === undefined ||
      (typeof value.payment.downpaymentPercentage === "number" &&
        Number.isInteger(value.payment.downpaymentPercentage) &&
        value.payment.downpaymentPercentage >= 1 &&
        value.payment.downpaymentPercentage <= 99)
    ) ||
    !(
      value.payment.fullAmount === undefined ||
      typeof value.payment.fullAmount === "string"
    ) ||
    typeof value.payment.requiredAmount !== "string"
  )
    invalidResponse();
  parseAvailabilityFields(value.availability);
  return {
    ...value,
    pricing: {
      ...value.pricing,
      breakdown: isPricingBreakdown(value.pricing.breakdown)
        ? value.pricing.breakdown
        : [],
    },
  } as unknown as PublicReservationQuote;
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
  input: Omit<PublicReservationQuoteInput, "packageId">,
  signal?: AbortSignal,
): Promise<PackageAvailability> {
  const params = new URLSearchParams({
    startDate: input.startDate,
    guestCount: String(input.guestCount),
  });
  if (input.endDate) params.set("endDate", input.endDate);
  return parseAvailability(
    await apiRequest<unknown>(
      `/public/packages/${encodeURIComponent(slug)}/availability?${params}`,
      { authenticated: false, retryOnUnauthorized: false, signal },
    ),
  );
}

export async function quotePublicReservation(
  input: PublicReservationQuoteInput,
  signal?: AbortSignal,
): Promise<PublicReservationQuote> {
  return parseQuote(
    await apiRequest<unknown>("/public/reservations/quote", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      signal,
      body: JSON.stringify({
        ...input,
        selectedExtras: input.selectedExtras ?? [],
      }),
    }),
  );
}

export function formatPackagePrice(
  amount: string | null,
  pricingMode: PackagePricingMode,
  type?: PackageType,
): string {
  if (amount === null) return "Price unavailable";
  const match = /^(\d+)(?:\.(\d+))?$/.exec(amount);
  if (!match) return `₱${amount}`;
  const whole = match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = (match[2] ?? "").padEnd(2, "0").slice(0, 2);
  const suffix =
    type === "OVERNIGHT"
      ? " per night"
      : pricingMode === "PER_PERSON"
        ? " per person"
        : " per package";
  return `₱${whole}.${fraction}${suffix}`;
}

export function formatPackagePricing(
  item: Pick<PublicPackage, "type" | "pricingMode" | "basePrice">,
): string {
  return formatPackagePrice(item.basePrice, item.pricingMode, item.type);
}
