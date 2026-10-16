import { ApiRequestError, apiRequest } from "@/lib/api";
import type { PaymentSummary } from "@/lib/reservations/types";
import type {
  UnifiedBookingItem,
  UnifiedBookingList,
  UnifiedBookingListQuery,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected bookings response.",
  });
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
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
    /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?Z$/,
  );
  return (
    match !== null && isIsoDate(match[1]) && Number.isFinite(Date.parse(value))
  );
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function parsePaymentSummary(value: unknown): PaymentSummary {
  if (!isRecord(value)) invalidResponse();
  if (
    !isMoney(value.paidAmount) ||
    !isMoney(value.refundedAmount) ||
    !isMoney(value.netPaidAmount) ||
    !isMoney(value.balanceDue) ||
    !["UNPAID", "PARTIALLY_PAID", "PAID", "REFUNDED"].includes(
      String(value.state),
    )
  )
    invalidResponse();
  return {
    paidAmount: value.paidAmount,
    refundedAmount: value.refundedAmount,
    netPaidAmount: value.netPaidAmount,
    balanceDue: value.balanceDue,
    state: value.state as PaymentSummary["state"],
  };
}

function parseUnit(value: unknown): UnifiedBookingItem["units"][number] {
  if (
    !isRecord(value) ||
    !isUuid(value.id) ||
    typeof value.code !== "string" ||
    typeof value.name !== "string" ||
    !isUuid(value.accommodationTypeId)
  )
    invalidResponse();
  return {
    id: value.id,
    code: value.code,
    name: value.name,
    accommodationTypeId: value.accommodationTypeId,
  };
}

function parseItem(value: unknown): UnifiedBookingItem {
  if (!isRecord(value)) invalidResponse();
  const packageValue = value.package;
  const stay = value.stay;
  const contact = value.contact;
  const paymentSummary = value.paymentSummary;
  if (
    !isRecord(packageValue) ||
    !isRecord(stay) ||
    !isRecord(contact) ||
    !(paymentSummary === null || isRecord(paymentSummary)) ||
    !Array.isArray(value.units)
  )
    invalidResponse();

  const valid =
    typeof value.key === "string" &&
    (value.source === "RESERVATION" ||
      value.source === "BOOKING_PAYMENT_REQUEST") &&
    isUuid(value.id) &&
    (value.reservationId === null || isUuid(value.reservationId)) &&
    (value.bookingPaymentRequestId === null ||
      isUuid(value.bookingPaymentRequestId)) &&
    typeof value.reference === "string" &&
    [
      "PENDING",
      "NEEDS_RECONCILIATION",
      "REJECTED",
      "CONFIRMED",
      "CHECKED_IN",
      "CHECKED_OUT",
      "CANCELLED",
    ].includes(String(value.status)) &&
    (value.reservationStatus === null ||
      ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED"].includes(
        String(value.reservationStatus),
      )) &&
    (value.requestStatus === null ||
      ["PENDING_REVIEW", "REQUIRES_RECONCILIATION", "REJECTED"].includes(
        String(value.requestStatus),
      )) &&
    ["VERIFIED", "PENDING_REVIEW", "NEEDS_RECONCILIATION", "REJECTED"].includes(
      String(value.verificationState),
    ) &&
    (value.paymentOption === "FULL" || value.paymentOption === "DOWNPAYMENT") &&
    isMoney(value.requiredInitialAmount) &&
    (value.submittedAmount === null || isMoney(value.submittedAmount)) &&
    (value.paymentSummary === null || isRecord(value.paymentSummary)) &&
    (value.balanceDue === null || isMoney(value.balanceDue)) &&
    typeof value.inventoryHeld === "boolean" &&
    isUuid(packageValue.id) &&
    typeof packageValue.name === "string" &&
    (packageValue.type === "DAY_TOUR" || packageValue.type === "OVERNIGHT") &&
    (packageValue.pricingMode === "PER_PERSON" ||
      packageValue.pricingMode === "FIXED") &&
    isIsoDate(stay.startDate) &&
    isIsoDate(stay.endDate) &&
    typeof stay.guestCount === "number" &&
    Number.isInteger(stay.guestCount) &&
    stay.guestCount > 0 &&
    typeof contact.firstName === "string" &&
    typeof contact.lastName === "string" &&
    isNullableString(contact.email) &&
    typeof contact.phone === "string" &&
    isIsoDateTime(value.createdAt) &&
    (value.submittedAt === null || isIsoDateTime(value.submittedAt));
  if (!valid) invalidResponse();
  return {
    key: value.key,
    source: value.source,
    id: value.id,
    reservationId: value.reservationId,
    bookingPaymentRequestId: value.bookingPaymentRequestId,
    reference: value.reference,
    status: value.status as UnifiedBookingItem["status"],
    reservationStatus:
      value.reservationStatus as UnifiedBookingItem["reservationStatus"],
    requestStatus: value.requestStatus as UnifiedBookingItem["requestStatus"],
    verificationState:
      value.verificationState as UnifiedBookingItem["verificationState"],
    paymentOption: value.paymentOption,
    requiredInitialAmount: value.requiredInitialAmount,
    submittedAmount: value.submittedAmount,
    paymentSummary:
      value.paymentSummary === null
        ? null
        : parsePaymentSummary(value.paymentSummary),
    balanceDue: value.balanceDue,
    inventoryHeld: value.inventoryHeld,
    units: value.units.map(parseUnit),
    package: {
      id: packageValue.id,
      name: packageValue.name,
      type: packageValue.type,
      pricingMode: packageValue.pricingMode,
    },
    stay: {
      startDate: stay.startDate,
      endDate: stay.endDate,
      guestCount: stay.guestCount,
    },
    contact: {
      firstName: contact.firstName,
      lastName: contact.lastName,
      email: contact.email,
      phone: contact.phone,
    },
    createdAt: value.createdAt,
    submittedAt: value.submittedAt,
  } as UnifiedBookingItem;
}

function parseList(value: unknown): UnifiedBookingList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  const pagination = value.pagination;
  if (
    !isRecord(pagination) ||
    !(
      typeof pagination.page === "number" &&
      Number.isInteger(pagination.page) &&
      pagination.page > 0 &&
      typeof pagination.limit === "number" &&
      Number.isInteger(pagination.limit) &&
      pagination.limit > 0 &&
      typeof pagination.total === "number" &&
      Number.isInteger(pagination.total) &&
      pagination.total >= 0 &&
      typeof pagination.totalPages === "number" &&
      Number.isInteger(pagination.totalPages) &&
      pagination.totalPages >= 0
    )
  )
    invalidResponse();
  return {
    data: value.data.map(parseItem),
    pagination: {
      page: pagination.page as number,
      limit: pagination.limit as number,
      total: pagination.total as number,
      totalPages: pagination.totalPages as number,
    },
  };
}

export async function listBookings(
  query: UnifiedBookingListQuery = {},
): Promise<UnifiedBookingList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.source && query.source !== "ALL")
    params.set("source", query.source);
  if (query.status) params.set("status", query.status);
  if (query.type) params.set("type", query.type);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseList(await apiRequest<unknown>(`/bookings${suffix}`));
}
