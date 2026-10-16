import { filterReviewList } from "@/lib/payments/filter-review-list";
import type { PaymentListFilters } from "@/lib/payments/types";
import { ApiRequestError, apiRequest } from "@/lib/api";
import { isBookingExtraSnapshot } from "@/lib/booking-extras";
import {
  hasValidReceivingAccountDetails,
  normalizeReceivingAccountDetails,
} from "@/lib/payment-accounts/payment-accounts-api";
import type {
  BookingPaymentConflict,
  BookingPaymentRequest,
  BookingPaymentRequestStatus,
  StaffBookingPaymentRequest,
  StaffBookingPaymentRequestList,
  SubmitBookingPaymentRequestInput,
} from "./types";
import type { ReservationAssignmentInput } from "@/lib/reservations/types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected booking payment response.",
  });
}

const statuses: BookingPaymentRequestStatus[] = [
  "PENDING_REVIEW",
  "APPROVED",
  "REJECTED",
  "REQUIRES_RECONCILIATION",
];
const conflicts: BookingPaymentConflict[] = [
  "PRICE_CHANGED",
  "INVENTORY_UNAVAILABLE",
  "AMOUNT_MISMATCH",
];

export function parseBookingPaymentRequest(
  value: unknown,
): BookingPaymentRequest {
  if (
    !record(value) ||
    !record(value.booking) ||
    !record(value.booking.package) ||
    !record(value.booking.stay) ||
    !record(value.booking.contact) ||
    !record(value.booking.pricing) ||
    !record(value.booking.schedule) ||
    !record(value.proof) ||
    typeof value.reference !== "string" ||
    !statuses.includes(value.status as BookingPaymentRequestStatus) ||
    !(
      value.conflict === null ||
      conflicts.includes(value.conflict as BookingPaymentConflict)
    ) ||
    typeof value.inventoryHeld !== "boolean" ||
    typeof value.quotedTotalAmount !== "string" ||
    typeof value.totalAmount !== "string" ||
    !(
      value.paymentOption === "FULL" || value.paymentOption === "DOWNPAYMENT"
    ) ||
    typeof value.downpaymentPercentage !== "number" ||
    !Number.isInteger(value.downpaymentPercentage) ||
    value.downpaymentPercentage < 1 ||
    value.downpaymentPercentage > 99 ||
    typeof value.requiredInitialAmount !== "string" ||
    typeof value.amount !== "string" ||
    Object.prototype.hasOwnProperty.call(value, "method") ||
    typeof value.booking.package.id !== "string" ||
    typeof value.booking.package.name !== "string" ||
    !(
      value.booking.package.type === "DAY_TOUR" ||
      value.booking.package.type === "OVERNIGHT"
    ) ||
    !(
      value.booking.package.pricingMode === "PER_PERSON" ||
      value.booking.package.pricingMode === "FIXED"
    ) ||
    !Array.isArray(value.booking.package.accommodationRequirements) ||
    !value.booking.package.accommodationRequirements.every(
      (requirement) =>
        record(requirement) &&
        typeof requirement.accommodationTypeId === "string" &&
        typeof requirement.accommodationTypeName === "string" &&
        typeof requirement.maxGuestsPerUnit === "number" &&
        typeof requirement.quantity === "number",
    ) ||
    typeof value.booking.stay.startDate !== "string" ||
    typeof value.booking.stay.endDate !== "string" ||
    typeof value.booking.stay.guestCount !== "number" ||
    typeof value.booking.stay.numberOfNights !== "number" ||
    typeof value.booking.contact.firstName !== "string" ||
    typeof value.booking.contact.lastName !== "string" ||
    !nullableString(value.booking.contact.email) ||
    typeof value.booking.contact.phone !== "string" ||
    !nullableString(value.booking.specialRequests) ||
    !Array.isArray(value.booking.extras) ||
    !value.booking.extras.every(isBookingExtraSnapshot) ||
    typeof value.booking.pricing.chargedEntranceGuestCount !== "number" ||
    typeof value.booking.pricing.packageSubtotal !== "string" ||
    typeof value.booking.pricing.entranceSubtotal !== "string" ||
    typeof value.booking.pricing.extrasSubtotal !== "string" ||
    typeof value.booking.pricing.totalAmount !== "string" ||
    typeof value.booking.schedule.checkInTime !== "string" ||
    typeof value.booking.schedule.checkOutTime !== "string" ||
    value.booking.schedule.timezone !== "Asia/Manila" ||
    typeof value.booking.schedule.scheduledCheckInAt !== "string" ||
    typeof value.booking.schedule.scheduledCheckOutAt !== "string" ||
    typeof value.submittedAt !== "string" ||
    !nullableString(value.reviewedAt) ||
    !nullableString(value.rejectionReason) ||
    !nullableString(value.bookingReference) ||
    typeof value.proof.url !== "string" ||
    typeof value.proof.expiresAt !== "string"
  )
    invalidResponse();
  return value as unknown as BookingPaymentRequest;
}

function parseStaffBookingPaymentRequest(
  value: unknown,
): StaffBookingPaymentRequest {
  const base = parseBookingPaymentRequest(value);
  if (
    !record(value) ||
    typeof value.id !== "string" ||
    !hasValidReceivingAccountDetails(value) ||
    !nullableString(value.externalReference) ||
    !nullableString(value.reservationId) ||
    !nullableString(value.paymentId) ||
    !(
      value.reviewedBy === null ||
      (record(value.reviewedBy) &&
        typeof value.reviewedBy.id === "string" &&
        typeof value.reviewedBy.firstName === "string" &&
        typeof value.reviewedBy.lastName === "string" &&
        typeof value.reviewedBy.email === "string")
    ) ||
    !Array.isArray(value.heldUnits) ||
    !value.heldUnits.every(
      (unit) =>
        record(unit) &&
        typeof unit.id === "string" &&
        typeof unit.code === "string" &&
        typeof unit.accommodationTypeId === "string",
    )
  )
    invalidResponse();
  return {
    ...base,
    ...value,
    ...normalizeReceivingAccountDetails(value),
  } as unknown as StaffBookingPaymentRequest;
}

export async function submitBookingPaymentRequest(
  input: SubmitBookingPaymentRequestInput,
): Promise<BookingPaymentRequest> {
  const externalReference = input.externalReference?.trim();
  if (!externalReference || externalReference.length > 150) {
    throw new ApiRequestError({
      status: 400,
      message: "Enter a payment reference of 1–150 characters.",
    });
  }
  const form = new FormData();
  form.set("packageId", input.packageId);
  form.set("startDate", input.startDate);
  if (input.endDate) form.set("endDate", input.endDate);
  form.set("guestCount", String(input.guestCount));
  form.set("selectedExtras", JSON.stringify(input.selectedExtras ?? []));
  form.set("firstName", input.firstName);
  form.set("lastName", input.lastName);
  form.set("email", input.email);
  form.set("phone", input.phone);
  if (input.specialRequests) form.set("specialRequests", input.specialRequests);
  form.set("quotedTotalAmount", input.quotedTotalAmount);
  form.set("paymentOption", input.paymentOption ?? "FULL");
  form.set("amount", input.amount);
  form.set("externalReference", externalReference);
  form.set("idempotencyKey", input.idempotencyKey);
  form.set("file", input.file);

  return parseBookingPaymentRequest(
    await apiRequest<unknown>("/public/booking-payment-requests", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: form,
    }),
  );
}

export async function lookupBookingPaymentRequest(input: {
  reference: string;
}): Promise<BookingPaymentRequest> {
  return parseBookingPaymentRequest(
    await apiRequest<unknown>("/public/booking-payment-requests/lookup", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: JSON.stringify({ reference: input.reference.trim().toUpperCase() }),
    }),
  );
}

export async function listStaffBookingPaymentRequests(
  query: {
    status?: BookingPaymentRequestStatus | "ALL";
    page?: number;
    limit?: number;
  } & Omit<PaymentListFilters, "method"> = {},
): Promise<StaffBookingPaymentRequestList> {
  return filterReviewList(
    query,
    ["PENDING_REVIEW", "REQUIRES_RECONCILIATION", "APPROVED", "REJECTED"],
    async (status, page, limit) => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) params.set("status", status);
      const suffix = params.size ? `?${params}` : "";
      const response = await apiRequest<unknown>(
        `/booking-payment-requests${suffix}`,
      );
      if (!record(response) || !Array.isArray(response.data)) invalidResponse();
      const pagination = response.pagination;
      if (
        !record(pagination) ||
        !["page", "limit", "total", "totalPages"].every(
          (key) => typeof pagination[key] === "number",
        )
      )
        invalidResponse();
      return {
        data: response.data.map(parseStaffBookingPaymentRequest),
        pagination:
          pagination as unknown as StaffBookingPaymentRequestList["pagination"],
      };
    },
    (item) => [
      item.reference,
      item.booking.contact.firstName + " " + item.booking.contact.lastName,
      item.booking.contact.email,
      item.externalReference,
    ],
  );
}

export async function getStaffBookingPaymentRequest(
  id: string,
): Promise<StaffBookingPaymentRequest> {
  return parseStaffBookingPaymentRequest(
    await apiRequest<unknown>(
      `/booking-payment-requests/${encodeURIComponent(id)}`,
    ),
  );
}

export async function approveStaffBookingPaymentRequest(
  id: string,
  paymentAccountId: string,
): Promise<StaffBookingPaymentRequest> {
  return parseStaffBookingPaymentRequest(
    await apiRequest<unknown>(
      `/booking-payment-requests/${encodeURIComponent(id)}/approve`,
      { method: "POST", body: JSON.stringify({ paymentAccountId }) },
    ),
  );
}

export async function rejectStaffBookingPaymentRequest(
  id: string,
  reason: string,
): Promise<StaffBookingPaymentRequest> {
  return parseStaffBookingPaymentRequest(
    await apiRequest<unknown>(
      `/booking-payment-requests/${encodeURIComponent(id)}/reject`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  );
}

export async function replaceStaffBookingPaymentRequestAssignments(
  id: string,
  assignments: ReservationAssignmentInput[],
): Promise<StaffBookingPaymentRequest> {
  return parseStaffBookingPaymentRequest(
    await apiRequest<unknown>(
      `/booking-payment-requests/${encodeURIComponent(id)}/assignments`,
      { method: "PUT", body: JSON.stringify({ assignments }) },
    ),
  );
}
