import { hasValidVoucherPricing } from "@/lib/pricing/voucher-evidence";
import { ApiRequestError, apiRequest } from "@/lib/api";
import { isPricingBreakdown } from "@/lib/pricing/pricing-breakdown";
import type { BookingExtraSnapshot } from "@/lib/booking-extras";
import type { CheckoutHold, StartCheckoutHoldInput } from "./types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected checkout hold response.",
  });
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i.test(
      value,
    )
  );
}

function isMoney(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isIsoDateTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = value.match(
    /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?Z$/,
  );
  return (
    match !== null && isIsoDate(match[1]) && Number.isFinite(Date.parse(value))
  );
}

function isEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/i.test(
      value,
    )
  );
}

function isStayTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function isExtraSnapshot(value: unknown): value is BookingExtraSnapshot {
  return (
    record(value) &&
    isUuid(value.id) &&
    typeof value.name === "string" &&
    (value.pricingMode === "FLAT" ||
      value.pricingMode === "PER_GUEST" ||
      value.pricingMode === "PER_NIGHT" ||
      value.pricingMode === "PER_QUANTITY") &&
    isMoney(value.unitPrice) &&
    isPositiveInteger(value.quantity) &&
    isMoney(value.subtotal) &&
    (value.effect === "NONE" || value.effect === "EARLY_CHECK_IN") &&
    (value.earlyCheckInTime === null || isStayTime(value.earlyCheckInTime))
  );
}

function parseHold(value: unknown, referencePattern: RegExp): CheckoutHold {
  if (!record(value)) invalidResponse();
  const booking = value.booking;
  const packageValue = record(booking) ? booking.package : undefined;
  const stay = record(booking) ? booking.stay : undefined;
  const contact = record(booking) ? booking.contact : undefined;
  const pricing = record(booking) ? booking.pricing : undefined;
  const schedule = record(booking) ? booking.schedule : undefined;

  if (
    !referencePattern.test(String(value.reference)) ||
    !(
      value.status === "ACTIVE" ||
      value.status === "EXPIRED" ||
      value.status === "CONVERTED"
    ) ||
    !isIsoDateTime(value.expiresAt) ||
    !isMoney(value.totalAmount) ||
    !(
      value.paymentOption === "FULL" || value.paymentOption === "DOWNPAYMENT"
    ) ||
    !isPositiveInteger(value.downpaymentPercentage) ||
    value.downpaymentPercentage > 99 ||
    !isMoney(value.requiredInitialAmount) ||
    typeof value.inventoryHeld !== "boolean" ||
    !record(booking) ||
    !record(packageValue) ||
    !record(stay) ||
    !record(contact) ||
    !record(pricing) ||
    !record(schedule) ||
    !isUuid(packageValue.id) ||
    typeof packageValue.name !== "string" ||
    !(packageValue.type === "DAY_TOUR" || packageValue.type === "OVERNIGHT") ||
    !(
      packageValue.pricingMode === "PER_PERSON" ||
      packageValue.pricingMode === "FIXED"
    ) ||
    !(isMoney(packageValue.basePrice) || packageValue.basePrice === null) ||
    !(
      isMoney(packageValue.entrancePricePerGuest) ||
      packageValue.entrancePricePerGuest === null
    ) ||
    !(
      isNonNegativeInteger(packageValue.includedGuests) ||
      packageValue.includedGuests === null
    ) ||
    !Array.isArray(packageValue.inclusions) ||
    !packageValue.inclusions.every(
      (item) =>
        record(item) &&
        typeof item.text === "string" &&
        typeof item.position === "number",
    ) ||
    !Array.isArray(packageValue.accommodationRequirements) ||
    !packageValue.accommodationRequirements.every(
      (item) =>
        record(item) &&
        isUuid(item.accommodationTypeId) &&
        typeof item.accommodationTypeName === "string" &&
        isNonNegativeInteger(item.maxGuestsPerUnit) &&
        isPositiveInteger(item.quantity),
    ) ||
    !isIsoDate(stay.startDate) ||
    !isIsoDate(stay.endDate) ||
    !isPositiveInteger(stay.guestCount) ||
    !isNonNegativeInteger(stay.numberOfNights) ||
    typeof contact.firstName !== "string" ||
    typeof contact.lastName !== "string" ||
    !(contact.email === null || isEmail(contact.email)) ||
    typeof contact.phone !== "string" ||
    !isNullableString(booking.specialRequests) ||
    !Array.isArray(booking.extras) ||
    !booking.extras.every(isExtraSnapshot) ||
    !isNonNegativeInteger(pricing.chargedEntranceGuestCount) ||
    !hasValidVoucherPricing(pricing) ||
    !(
      pricing.breakdown === undefined || isPricingBreakdown(pricing.breakdown)
    ) ||
    !isMoney(pricing.packageSubtotal) ||
    !isMoney(pricing.entranceSubtotal) ||
    !isMoney(pricing.extrasSubtotal) ||
    !isMoney(pricing.totalAmount) ||
    !isStayTime(schedule.checkInTime) ||
    !isStayTime(schedule.checkOutTime) ||
    schedule.timezone !== "Asia/Manila" ||
    !isIsoDateTime(schedule.scheduledCheckInAt) ||
    !isIsoDateTime(schedule.scheduledCheckOutAt)
  )
    invalidResponse();

  return value as unknown as CheckoutHold;
}

export function parseCheckoutHold(value: unknown): CheckoutHold {
  return parseHold(value, /^HOLD-[A-F0-9]{16}$/);
}

export function parseStaffCheckoutHold(value: unknown): CheckoutHold {
  return parseHold(value, /^STAFF-HOLD-[A-F0-9]{16}$/);
}

export async function createCheckoutHold(
  input: StartCheckoutHoldInput,
): Promise<CheckoutHold> {
  return parseCheckoutHold(
    await apiRequest<unknown>("/public/checkout-holds", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: JSON.stringify(input),
    }),
  );
}

export async function getCheckoutHold(
  reference: string,
): Promise<CheckoutHold> {
  return parseCheckoutHold(
    await apiRequest<unknown>(
      `/public/checkout-holds/${encodeURIComponent(reference.trim().toUpperCase())}`,
      { authenticated: false, retryOnUnauthorized: false },
    ),
  );
}
