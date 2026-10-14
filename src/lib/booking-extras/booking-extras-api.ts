import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  BookingExtra,
  BookingExtraEffect,
  BookingExtraList,
  BookingExtraListQuery,
  BookingExtraPackageType,
  BookingExtraPricingMode,
  BookingExtraSnapshot,
  BookingExtraStatus,
  CreateBookingExtraInput,
  PublicBookingExtra,
  UpdateBookingExtraInput,
} from "./types";

const statuses: BookingExtraStatus[] = ["ACTIVE", "INACTIVE"];
const packageTypes: BookingExtraPackageType[] = ["DAY_TOUR", "OVERNIGHT"];
const pricingModes: BookingExtraPricingMode[] = [
  "FLAT",
  "PER_GUEST",
  "PER_NIGHT",
  "PER_QUANTITY",
];
const effects: BookingExtraEffect[] = ["NONE", "EARLY_CHECK_IN"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected booking extras response.",
  });
}

function parsePublicBookingExtra(value: unknown): PublicBookingExtra {
  if (!isRecord(value)) invalidResponse();

  const valid =
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.slug === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    Array.isArray(value.applicablePackageTypes) &&
    value.applicablePackageTypes.length >= 1 &&
    value.applicablePackageTypes.every((item) =>
      packageTypes.includes(item as BookingExtraPackageType),
    ) &&
    pricingModes.includes(value.pricingMode as BookingExtraPricingMode) &&
    typeof value.price === "string" &&
    (value.maxQuantity === null ||
      (typeof value.maxQuantity === "number" &&
        Number.isInteger(value.maxQuantity) &&
        value.maxQuantity > 0)) &&
    effects.includes(value.effect as BookingExtraEffect) &&
    (typeof value.earlyCheckInTime === "string" ||
      value.earlyCheckInTime === null);

  if (!valid) invalidResponse();
  return value as unknown as PublicBookingExtra;
}

export function parseBookingExtra(value: unknown): BookingExtra {
  if (!isRecord(value)) invalidResponse();

  const valid =
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.slug === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    statuses.includes(value.status as BookingExtraStatus) &&
    Array.isArray(value.applicablePackageTypes) &&
    value.applicablePackageTypes.length >= 1 &&
    value.applicablePackageTypes.every((item) =>
      packageTypes.includes(item as BookingExtraPackageType),
    ) &&
    pricingModes.includes(value.pricingMode as BookingExtraPricingMode) &&
    typeof value.price === "string" &&
    (value.maxQuantity === null ||
      (typeof value.maxQuantity === "number" &&
        Number.isInteger(value.maxQuantity) &&
        value.maxQuantity > 0)) &&
    effects.includes(value.effect as BookingExtraEffect) &&
    (typeof value.earlyCheckInTime === "string" ||
      value.earlyCheckInTime === null) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";

  if (!valid) invalidResponse();
  return value as unknown as BookingExtra;
}

export function isBookingExtraSnapshot(
  value: unknown,
): value is BookingExtraSnapshot {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    pricingModes.includes(value.pricingMode as BookingExtraPricingMode) &&
    typeof value.unitPrice === "string" &&
    typeof value.quantity === "number" &&
    Number.isInteger(value.quantity) &&
    value.quantity > 0 &&
    typeof value.subtotal === "string" &&
    effects.includes(value.effect as BookingExtraEffect) &&
    (typeof value.earlyCheckInTime === "string" ||
      value.earlyCheckInTime === null)
  );
}

export function parseBookingExtraList(value: unknown): BookingExtraList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  const pagination = value.pagination;
  if (
    !isRecord(pagination) ||
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof pagination[key] === "number",
    )
  )
    invalidResponse();

  return {
    data: value.data.map(parseBookingExtra),
    pagination: pagination as unknown as BookingExtraList["pagination"],
  };
}

export async function listBookingExtras(
  query: BookingExtraListQuery = {},
): Promise<BookingExtraList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.packageType) params.set("packageType", query.packageType);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseBookingExtraList(
    await apiRequest<unknown>(`/booking-extras${suffix}`),
  );
}

export async function listPublicBookingExtras(
  packageType: BookingExtraPackageType,
): Promise<PublicBookingExtra[]> {
  const response = await apiRequest<unknown>(
    `/public/booking-extras?packageType=${packageType}`,
    { authenticated: false, retryOnUnauthorized: false },
  );
  if (!isRecord(response) || !Array.isArray(response.data)) invalidResponse();
  return response.data.map(parsePublicBookingExtra);
}

export async function getBookingExtra(id: string): Promise<BookingExtra> {
  return parseBookingExtra(
    await apiRequest<unknown>(`/booking-extras/${encodeURIComponent(id)}`),
  );
}

export async function createBookingExtra(
  input: CreateBookingExtraInput,
): Promise<BookingExtra> {
  return parseBookingExtra(
    await apiRequest<unknown>("/booking-extras", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateBookingExtra(
  id: string,
  input: UpdateBookingExtraInput,
): Promise<BookingExtra> {
  return parseBookingExtra(
    await apiRequest<unknown>(`/booking-extras/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}
