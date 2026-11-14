import {
  type VoucherPricing,
  hasValidVoucherPricing,
} from "@/lib/pricing/voucher-evidence";
import { ApiRequestError, apiRequest } from "@/lib/api";
import { isPricingBreakdown } from "@/lib/pricing/pricing-breakdown";
import type {
  PublicReservation,
  PublicReservationOccupants,
  ReplacePublicOccupantsInput,
} from "./types";
import type { ReservationOccupant } from "@/lib/guests/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected public reservation response.",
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

function isBookingReference(value: unknown): value is string {
  return typeof value === "string" && /^MUNI-[A-F0-9]{16}$/.test(value);
}

function isMoney(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,10}\.\d{2}$/.test(value);
}

function isStrictMoney(value: unknown): value is string {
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
    /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?Z$/,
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

function isExtraSnapshot(value: unknown): boolean {
  return (
    isRecord(value) &&
    isUuid(value.id) &&
    typeof value.name === "string" &&
    (value.pricingMode === "FLAT" ||
      value.pricingMode === "PER_GUEST" ||
      value.pricingMode === "PER_NIGHT" ||
      value.pricingMode === "PER_QUANTITY") &&
    isStrictMoney(value.unitPrice) &&
    isPositiveInteger(value.quantity) &&
    isStrictMoney(value.subtotal) &&
    (value.effect === "NONE" || value.effect === "EARLY_CHECK_IN") &&
    (value.earlyCheckInTime === null || isStayTime(value.earlyCheckInTime))
  );
}

function parseReservation(value: unknown): PublicReservation {
  if (!isRecord(value)) invalidResponse();
  const packageValue = value.package;
  const stay = value.stay;
  const schedule = value.schedule;
  const lifecycle = value.lifecycle;
  const contact = value.contact;
  const registration = value.occupantRegistration;
  const pricing = value.pricing;
  const paymentSummary = value.paymentSummary;
  const deposit = value.deposit;

  if (
    !isRecord(packageValue) ||
    !isRecord(stay) ||
    !isRecord(schedule) ||
    !isRecord(lifecycle) ||
    !isRecord(contact) ||
    !isRecord(registration) ||
    !isRecord(pricing) ||
    !isRecord(paymentSummary) ||
    !isRecord(deposit) ||
    !isBookingReference(value.bookingReference) ||
    !(
      value.bookingVersion === undefined ||
      isNonNegativeInteger(value.bookingVersion)
    ) ||
    !(
      value.changeStatus === undefined ||
      value.changeStatus === "NONE" ||
      value.changeStatus === "PENDING_REVIEW" ||
      value.changeStatus === "AWAITING_CONTACT"
    ) ||
    !(
      value.bookingType === "ADVANCE_RESERVATION" ||
      value.bookingType === "WALK_IN"
    ) ||
    !["CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED"].includes(
      value.status as string,
    ) ||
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
    !packageValue.inclusions.every((item) => typeof item === "string") ||
    !Array.isArray(packageValue.accommodationRequirements) ||
    !packageValue.accommodationRequirements.every(
      (item) =>
        isRecord(item) &&
        isUuid(item.accommodationTypeId) &&
        typeof item.accommodationTypeName === "string" &&
        isPositiveInteger(item.maxGuestsPerUnit) &&
        isPositiveInteger(item.quantity),
    ) ||
    !isIsoDate(stay.startDate) ||
    !isIsoDate(stay.endDate) ||
    !isPositiveInteger(stay.guestCount) ||
    !isNonNegativeInteger(stay.numberOfNights) ||
    !isStayTime(schedule.checkInTime) ||
    !isStayTime(schedule.checkOutTime) ||
    schedule.timezone !== "Asia/Manila" ||
    !isIsoDateTime(schedule.scheduledCheckInAt) ||
    !isIsoDateTime(schedule.scheduledCheckOutAt) ||
    !(lifecycle.checkedInAt === null || isIsoDateTime(lifecycle.checkedInAt)) ||
    !(
      lifecycle.checkedOutAt === null || isIsoDateTime(lifecycle.checkedOutAt)
    ) ||
    typeof contact.firstName !== "string" ||
    typeof contact.lastName !== "string" ||
    !(contact.email === null || isEmail(contact.email)) ||
    typeof contact.phone !== "string" ||
    !isNullableString(value.specialRequests) ||
    !Array.isArray(value.extras) ||
    !value.extras.every(isExtraSnapshot) ||
    !isPositiveInteger(registration.expectedCount) ||
    !isNonNegativeInteger(registration.registeredCount) ||
    typeof registration.complete !== "boolean" ||
    !hasValidVoucherPricing(pricing) ||
    !isNonNegativeInteger(pricing.chargedEntranceGuestCount) ||
    !(
      pricing.breakdown === undefined ||
      pricing.breakdown === null ||
      isPricingBreakdown(pricing.breakdown)
    ) ||
    !isMoney(pricing.packageSubtotal) ||
    !isMoney(pricing.entranceSubtotal) ||
    !isMoney(pricing.extrasSubtotal) ||
    !isMoney(pricing.totalAmount) ||
    !isStrictMoney(paymentSummary.paidAmount) ||
    !isStrictMoney(paymentSummary.refundedAmount) ||
    !isStrictMoney(paymentSummary.netPaidAmount) ||
    !isStrictMoney(paymentSummary.balanceDue) ||
    !["UNPAID", "PARTIALLY_PAID", "PAID", "REFUNDED"].includes(
      paymentSummary.state as string,
    ) ||
    !(
      deposit.paymentOption === undefined ||
      deposit.paymentOption === "FULL" ||
      deposit.paymentOption === "DOWNPAYMENT"
    ) ||
    typeof deposit.percentage !== "number" ||
    !Number.isInteger(deposit.percentage) ||
    deposit.percentage < 1 ||
    deposit.percentage > 100 ||
    !isMoney(deposit.requiredAmount) ||
    typeof deposit.satisfied !== "boolean" ||
    !isIsoDateTime(value.createdAt)
  )
    invalidResponse();

  return {
    bookingVersion: value.bookingVersion,
    changeStatus: value.changeStatus,
    bookingReference: value.bookingReference,
    bookingType: value.bookingType,
    status: value.status as PublicReservation["status"],
    package: {
      id: packageValue.id,
      name: packageValue.name,
      type: packageValue.type,
      pricingMode: packageValue.pricingMode,
      basePrice: packageValue.basePrice,
      additionalGuestPrice: packageValue.additionalGuestPrice as
        string | null | undefined,
      entrancePricePerGuest: packageValue.entrancePricePerGuest,
      includedGuests: packageValue.includedGuests,
      inclusions: packageValue.inclusions,
      accommodationRequirements: packageValue.accommodationRequirements.map(
        (item) => ({
          accommodationTypeId: item.accommodationTypeId,
          accommodationTypeName: item.accommodationTypeName,
          maxGuestsPerUnit: item.maxGuestsPerUnit,
          quantity: item.quantity,
        }),
      ),
    },
    stay: {
      startDate: stay.startDate,
      endDate: stay.endDate,
      guestCount: stay.guestCount,
      numberOfNights: stay.numberOfNights,
    },
    schedule: {
      checkInTime: schedule.checkInTime,
      checkOutTime: schedule.checkOutTime,
      timezone: "Asia/Manila",
      scheduledCheckInAt: schedule.scheduledCheckInAt,
      scheduledCheckOutAt: schedule.scheduledCheckOutAt,
    },
    lifecycle: {
      checkedInAt: lifecycle.checkedInAt,
      checkedOutAt: lifecycle.checkedOutAt,
    },
    contact: {
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email,
      phone: contact.phone,
    },
    specialRequests: value.specialRequests,
    extras: value.extras.map((extra) => ({
      id: extra.id,
      name: extra.name,
      pricingMode: extra.pricingMode,
      unitPrice: extra.unitPrice,
      quantity: extra.quantity,
      subtotal: extra.subtotal,
      effect: extra.effect,
      earlyCheckInTime: extra.earlyCheckInTime,
    })),
    occupantRegistration: {
      expectedCount: registration.expectedCount,
      registeredCount: registration.registeredCount,
      complete: registration.complete,
    },
    pricing: {
      voucher: (pricing as VoucherPricing).voucher,
      discountAmount: (pricing as VoucherPricing).discountAmount,
      discountAllocations: (pricing as VoucherPricing).discountAllocations,
      breakdown: pricing.breakdown ?? null,
      chargedEntranceGuestCount: pricing.chargedEntranceGuestCount,
      chargedAdditionalGuestCount: pricing.chargedAdditionalGuestCount as
        number | undefined,
      packageSubtotal: pricing.packageSubtotal,
      entranceSubtotal: pricing.entranceSubtotal,
      additionalGuestSubtotal: pricing.additionalGuestSubtotal as
        string | undefined,
      extrasSubtotal: pricing.extrasSubtotal,
      totalAmount: pricing.totalAmount,
    },
    paymentSummary: {
      paidAmount: paymentSummary.paidAmount,
      refundedAmount: paymentSummary.refundedAmount,
      netPaidAmount: paymentSummary.netPaidAmount,
      balanceDue: paymentSummary.balanceDue,
      state:
        paymentSummary.state as PublicReservation["paymentSummary"]["state"],
    },
    deposit: {
      paymentOption: deposit.paymentOption,
      percentage: deposit.percentage,
      requiredAmount: deposit.requiredAmount,
      satisfied: deposit.satisfied,
    },
    createdAt: value.createdAt,
  };
}

function parseOccupant(value: unknown): ReservationOccupant {
  if (
    !isRecord(value) ||
    !isUuid(value.id) ||
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    !(value.category === "ADULT" || value.category === "MINOR") ||
    !(value.dateOfBirth === null || isIsoDate(value.dateOfBirth)) ||
    !(value.email === null || isEmail(value.email)) ||
    !(value.phone === null || typeof value.phone === "string")
  )
    invalidResponse();
  return {
    id: value.id,
    firstName: value.firstName,
    lastName: value.lastName,
    category: value.category,
    dateOfBirth: value.dateOfBirth,
    email: value.email,
    phone: value.phone,
  };
}

function parseOccupantRegistration(value: unknown): PublicReservationOccupants {
  if (
    !isRecord(value) ||
    !isBookingReference(value.bookingReference) ||
    !isPositiveInteger(value.expectedCount) ||
    !isNonNegativeInteger(value.registeredCount) ||
    typeof value.complete !== "boolean" ||
    !Array.isArray(value.occupants)
  )
    invalidResponse();
  return {
    bookingReference: value.bookingReference,
    expectedCount: value.expectedCount,
    registeredCount: value.registeredCount,
    complete: value.complete,
    occupants: value.occupants.map(parseOccupant),
  };
}

function bodyForReference(bookingReference: string): string {
  return JSON.stringify({
    bookingReference: bookingReference.trim().toUpperCase(),
  });
}

export async function lookupPublicReservation(
  bookingReference: string,
): Promise<PublicReservation> {
  return parseReservation(
    await apiRequest<unknown>("/public/reservations/lookup", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: bodyForReference(bookingReference),
    }),
  );
}

export async function lookupPublicOccupants(
  bookingReference: string,
): Promise<PublicReservationOccupants> {
  return parseOccupantRegistration(
    await apiRequest<unknown>("/public/reservations/occupants/lookup", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: bodyForReference(bookingReference),
    }),
  );
}

export async function replacePublicOccupants(
  input: ReplacePublicOccupantsInput,
): Promise<PublicReservationOccupants> {
  return parseOccupantRegistration(
    await apiRequest<unknown>("/public/reservations/occupants", {
      method: "PUT",
      authenticated: false,
      retryOnUnauthorized: false,
      body: JSON.stringify({
        bookingReference: input.bookingReference.trim().toUpperCase(),
        email: input.email.trim().toLowerCase(),
        occupants: input.occupants,
      }),
    }),
  );
}
