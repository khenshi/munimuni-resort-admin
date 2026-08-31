import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  CreateReservationInput,
  ExtendPaymentDeadlineInput,
  MutableReservationStatus,
  ReservationAssignmentInput,
  ReservationList,
  ReservationListQuery,
  ReservationPricingMode,
  ReservationStatus,
  ReservationType,
  StaffReservation,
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
  return ["PENDING", "CONFIRMED", "REJECTED", "CANCELLED", "EXPIRED"].includes(
    String(value),
  );
}

function isReservationType(value: unknown): value is ReservationType {
  return value === "DAY_TOUR" || value === "OVERNIGHT";
}

function isPricingMode(value: unknown): value is ReservationPricingMode {
  return value === "PER_PERSON" || value === "FIXED";
}

function parseReservation(value: unknown): StaffReservation {
  if (!isRecord(value)) invalidResponse();

  const packageValue = value.package;
  const stay = value.stay;
  const contact = value.contact;
  const registration = value.occupantRegistration;
  const pricing = value.pricing;
  const payment = value.paymentSummary;
  const deposit = value.deposit;

  if (
    !isRecord(packageValue) ||
    !isRecord(stay) ||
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
    typeof contact.firstName === "string" &&
    typeof contact.lastName === "string" &&
    typeof contact.email === "string" &&
    typeof contact.phone === "string" &&
    isNullableString(value.specialRequests) &&
    typeof registration.expectedCount === "number" &&
    typeof registration.registeredCount === "number" &&
    typeof registration.complete === "boolean" &&
    typeof pricing.chargedEntranceGuestCount === "number" &&
    typeof pricing.packageSubtotal === "string" &&
    typeof pricing.entranceSubtotal === "string" &&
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
    typeof deposit.paymentDeadline === "string" &&
    typeof deposit.satisfied === "boolean" &&
    isNullableString(value.internalNotes) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";

  if (!valid) invalidResponse();
  return value as unknown as StaffReservation;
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
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseList(await apiRequest<unknown>(`/reservations${suffix}`));
}

export async function createReservation(
  input: CreateReservationInput,
): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>("/reservations", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function getReservation(id: string): Promise<StaffReservation> {
  return parseReservation(
    await apiRequest<unknown>(`/reservations/${encodeURIComponent(id)}`),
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
