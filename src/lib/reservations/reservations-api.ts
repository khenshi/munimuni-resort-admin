import { ApiRequestError, apiRequest } from "@/lib/api";
import { isBookingExtraSnapshot } from "@/lib/booking-extras";
import type {
  ExtendPaymentDeadlineInput,
  MutableReservationStatus,
  ReservationAssignmentInput,
  ReservationChangeStatus,
  ReservationList,
  ReservationListQuery,
  ReservationPricingMode,
  ReservationStatus,
  ReservationType,
  StaffReservation,
  StayReadiness,
  StayReadinessBlocker,
  WalkInPaymentEvidenceResponse,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected reservation response.",
  });
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function isReservationStatus(value: unknown): value is ReservationStatus {
  return [
    "PENDING",
    "CONFIRMED",
    "CHECKED_IN",
    "CHECKED_OUT",
    "REJECTED",
    "CANCELLED",
    "EXPIRED",
  ].includes(String(value));
}

function isReservationType(value: unknown): value is ReservationType {
  return value === "DAY_TOUR" || value === "OVERNIGHT";
}

function isReservationChangeStatus(
  value: unknown,
): value is ReservationChangeStatus {
  return ["NONE", "PENDING_REVIEW", "AWAITING_CONTACT"].includes(String(value));
}

function isPricingMode(value: unknown): value is ReservationPricingMode {
  return value === "PER_PERSON" || value === "FIXED";
}

export function parseReservation(value: unknown): StaffReservation {
  if (!isRecord(value)) invalidResponse();

  const packageValue = value.package;
  const stay = value.stay;
  const schedule = value.schedule;
  const lifecycle = value.lifecycle;
  const contact = value.contact;
  const registration = value.occupantRegistration;
  const pricing = value.pricing;
  const payment = value.paymentSummary;
  const deposit = value.deposit;

  if (
    !isRecord(packageValue) ||
    !isRecord(stay) ||
    !isRecord(schedule) ||
    !isRecord(lifecycle) ||
    !isRecord(contact) ||
    !isRecord(registration) ||
    !isRecord(pricing) ||
    !isRecord(payment) ||
    !isRecord(deposit) ||
    !Array.isArray(packageValue.inclusions) ||
    !packageValue.inclusions.every((item) => typeof item === "string") ||
    !Array.isArray(packageValue.accommodationRequirements) ||
    !packageValue.accommodationRequirements.every(
      (item) =>
        isRecord(item) &&
        typeof item.accommodationTypeId === "string" &&
        typeof item.accommodationTypeName === "string" &&
        typeof item.maxGuestsPerUnit === "number" &&
        typeof item.quantity === "number",
    ) ||
    !Array.isArray(value.unitAssignments) ||
    !value.unitAssignments.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        isRecord(item.accommodationType) &&
        typeof item.accommodationType.id === "string" &&
        typeof item.accommodationType.name === "string" &&
        isRecord(item.unit) &&
        typeof item.unit.id === "string" &&
        typeof item.unit.code === "string" &&
        typeof item.unit.name === "string",
    )
  ) {
    invalidResponse();
  }

  const valid =
    typeof value.id === "string" &&
    typeof value.bookingReference === "string" &&
    (value.bookingType === undefined ||
      value.bookingType === "ADVANCE_RESERVATION" ||
      value.bookingType === "WALK_IN") &&
    (value.bookingVersion === undefined ||
      (typeof value.bookingVersion === "number" &&
        Number.isInteger(value.bookingVersion) &&
        value.bookingVersion >= 0)) &&
    (value.changeStatus === undefined ||
      isReservationChangeStatus(value.changeStatus)) &&
    isReservationStatus(value.status) &&
    typeof packageValue.id === "string" &&
    typeof packageValue.name === "string" &&
    isReservationType(packageValue.type) &&
    isPricingMode(packageValue.pricingMode) &&
    isNullableString(packageValue.basePrice) &&
    isNullableString(packageValue.entrancePricePerGuest) &&
    (typeof packageValue.includedGuests === "number" ||
      packageValue.includedGuests === null) &&
    typeof stay.startDate === "string" &&
    typeof stay.endDate === "string" &&
    typeof stay.guestCount === "number" &&
    typeof stay.numberOfNights === "number" &&
    typeof schedule.checkInTime === "string" &&
    typeof schedule.checkOutTime === "string" &&
    schedule.timezone === "Asia/Manila" &&
    typeof schedule.scheduledCheckInAt === "string" &&
    typeof schedule.scheduledCheckOutAt === "string" &&
    isNullableString(lifecycle.checkedInAt) &&
    isNullableString(lifecycle.checkedOutAt) &&
    isNullableString(lifecycle.checkedInByUserId) &&
    isNullableString(lifecycle.checkedOutByUserId) &&
    typeof contact.firstName === "string" &&
    typeof contact.lastName === "string" &&
    isNullableString(contact.email) &&
    typeof contact.phone === "string" &&
    isNullableString(value.specialRequests) &&
    Array.isArray(value.extras) &&
    value.extras.every(isBookingExtraSnapshot) &&
    typeof registration.expectedCount === "number" &&
    typeof registration.registeredCount === "number" &&
    typeof registration.complete === "boolean" &&
    typeof pricing.chargedEntranceGuestCount === "number" &&
    typeof pricing.packageSubtotal === "string" &&
    typeof pricing.entranceSubtotal === "string" &&
    typeof pricing.extrasSubtotal === "string" &&
    typeof pricing.totalAmount === "string" &&
    typeof payment.paidAmount === "string" &&
    typeof payment.refundedAmount === "string" &&
    typeof payment.netPaidAmount === "string" &&
    typeof payment.balanceDue === "string" &&
    ["UNPAID", "PARTIALLY_PAID", "PAID", "REFUNDED"].includes(
      String(payment.state),
    ) &&
    typeof deposit.percentage === "number" &&
    typeof deposit.requiredAmount === "string" &&
    isNullableString(deposit.paymentDeadline) &&
    typeof deposit.satisfied === "boolean" &&
    isNullableString(value.internalNotes) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";

  if (!valid) invalidResponse();
  return {
    ...value,
    bookingVersion: value.bookingVersion ?? 0,
    changeStatus: value.changeStatus ?? "NONE",
  } as unknown as StaffReservation;
}

export function parseWalkInPaymentEvidence(
  value: unknown,
): WalkInPaymentEvidenceResponse {
  if (!isRecord(value)) invalidResponse();
  const evidence = value.evidence;
  if (!(
    evidence === null ||
    (isRecord(evidence) &&
      typeof evidence.url === "string" &&
      typeof evidence.expiresAt === "string")
  ))
    throw new ApiRequestError({
      status: 502,
      message:
        "The server returned an unexpected walk-in payment evidence response.",
    });
  return value as unknown as WalkInPaymentEvidenceResponse;
}

const stayBlockers: StayReadinessBlocker[] = [
  "BOOKING_REQUEST_PENDING",
  "AWAITING_CONTACT",
  "REFUND_PAYOUT_DUE",
  "WRONG_STATUS",
  "OUTSIDE_BOOKED_DATES",
  "BEFORE_CHECK_IN_TIME",
  "CHECK_IN_WINDOW_ENDED",
  "INCOMPLETE_OCCUPANTS",
  "PAYMENT_DUE",
  "INVALID_ASSIGNMENTS",
  "UNIT_OCCUPIED",
  "UNIT_NOT_CLEAN",
  "RENTAL_ITEMS_OUTSTANDING",
  "RENTAL_PAYMENT_DUE",
];

export function parseStayReadiness(value: unknown): StayReadiness {
  if (!isRecord(value)) invalidResponse();
  const schedule = value.schedule;
  const registration = value.occupantRegistration;
  const payment = value.paymentSummary;
  const checkIn = value.checkIn;
  const checkOut = value.checkOut;
  const validAction = (action: unknown) =>
    isRecord(action) &&
    typeof action.eligible === "boolean" &&
    Array.isArray(action.blockers) &&
    action.blockers.every((item) =>
      stayBlockers.includes(item as StayReadinessBlocker),
    );
  if (
    typeof value.reservationId !== "string" ||
    !isReservationStatus(value.status) ||
    typeof value.evaluatedAt !== "string" ||
    !isRecord(schedule) ||
    typeof schedule.checkInTime !== "string" ||
    typeof schedule.checkOutTime !== "string" ||
    schedule.timezone !== "Asia/Manila" ||
    typeof schedule.scheduledCheckInAt !== "string" ||
    typeof schedule.scheduledCheckOutAt !== "string" ||
    typeof value.overdue !== "boolean" ||
    !isRecord(registration) ||
    typeof registration.expectedCount !== "number" ||
    typeof registration.registeredCount !== "number" ||
    typeof registration.complete !== "boolean" ||
    !isRecord(payment) ||
    typeof payment.paidAmount !== "string" ||
    typeof payment.refundedAmount !== "string" ||
    typeof payment.netPaidAmount !== "string" ||
    typeof payment.balanceDue !== "string" ||
    !["UNPAID", "PARTIALLY_PAID", "PAID", "REFUNDED"].includes(
      String(payment.state),
    ) ||
    !validAction(checkIn) ||
    !validAction(checkOut)
  )
    invalidResponse();
  return value as unknown as StayReadiness;
}

function parseList(value: unknown): ReservationList {
  if (!isRecord(value) || !Array.isArray(value.data)) {
    invalidResponse();
  }
  const pagination = value.pagination;
  if (
    !isRecord(pagination) ||
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof pagination[key] === "number",
    )
  )
    invalidResponse();

  return {
    data: value.data.map(parseReservation),
    pagination: pagination as unknown as ReservationList["pagination"],
  };
}

export async function listReservations(
  query: ReservationListQuery = {},
): Promise<ReservationList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.type) params.set("type", query.type);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.overdue !== undefined) params.set("overdue", String(query.overdue));
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseList(await apiRequest<unknown>(`/reservations${suffix}`));
}

export async function getReservation(id: string): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(`/reservations/${encodeURIComponent(id)}`),
  );
}

export async function getWalkInPaymentEvidence(
  id: string,
): Promise<WalkInPaymentEvidenceResponse> {
  return parseWalkInPaymentEvidence(
    await apiRequest<unknown>(
      `/reservations/walk-ins/${encodeURIComponent(id)}/payment-evidence`,
    ),
  );
}

export async function updateReservationStatus(
  id: string,
  status: MutableReservationStatus,
): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
    ),
  );
}

export async function updateReservationNotes(
  id: string,
  internalNotes: string | null,
): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(`/reservations/${encodeURIComponent(id)}/notes`, {
      method: "PATCH",
      body: JSON.stringify({ internalNotes }),
    }),
  );
}

export async function replaceReservationAssignments(
  id: string,
  assignments: ReservationAssignmentInput[],
): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(id)}/assignments`,
      { method: "PUT", body: JSON.stringify({ assignments }) },
    ),
  );
}

export async function extendPaymentDeadline(
  id: string,
  input: ExtendPaymentDeadlineInput,
): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(id)}/payment-deadline`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function getStayReadiness(id: string): Promise<StayReadiness> {
  return parseStayReadiness(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(id)}/stay-readiness`,
    ),
  );
}

export async function checkInReservation(
  id: string,
): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(id)}/check-in`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    ),
  );
}

export async function checkOutReservation(
  id: string,
): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(id)}/check-out`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    ),
  );
}
