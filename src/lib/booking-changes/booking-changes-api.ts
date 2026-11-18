import { hasValidVoucherPricing } from "@/lib/pricing/voucher-evidence";
import { isBookingExtraSnapshot } from "@/lib/booking-extras";
import { isPricingBreakdown } from "@/lib/pricing/pricing-breakdown";
import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  ApproveBookingChangeInput,
  BookingChangeFeeQuote,
  BookingChangeKind,
  BookingChangeList,
  BookingChangeListQuery,
  BookingChangePreview,
  BookingChangePreviewInput,
  BookingChangeProposal,
  BookingChangeSettlement,
  BookingChangeSource,
  BookingChangeStatus,
  BookingHoldInput,
  BookingPaymentOption,
  BookingRefundTiming,
  BookingSubmissionEligibility,
  BookingRevisionList,
  DirectBookingChangeInput,
  RejectBookingChangeInput,
  StaffBookingChange,
} from "./types";
import type { RecordPaymentInput } from "@/lib/payments/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected booking change response.",
  });
}

function isMoney(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function isPaymentOption(value: unknown): value is BookingPaymentOption | null {
  return value === null || value === "FULL" || value === "DOWNPAYMENT";
}

function isRefundTiming(value: unknown): value is BookingRefundTiming | null {
  return value === null || value === "NOW" || value === "CHECK_IN_DAY";
}

function isKind(value: unknown): value is BookingChangeKind {
  return ["AMENDMENT", "CANCELLATION", "REVISION_HOLD"].includes(String(value));
}

function isStatus(value: unknown): value is BookingChangeStatus {
  return [
    "PENDING",
    "AWAITING_CONTACT",
    "AWAITING_PAYMENT",
    "APPROVED",
    "REJECTED",
    "WITHDRAWN",
    "SUPERSEDED",
    "EXPIRED",
  ].includes(String(value));
}

function isSource(value: unknown): value is BookingChangeSource {
  return value === "GUEST" || value === "STAFF";
}

function isSchedule(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.checkInTime === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.checkInTime) &&
    typeof value.checkOutTime === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.checkOutTime) &&
    (value.timezone === undefined || value.timezone === "Asia/Manila") &&
    (value.scheduledCheckInAt === undefined ||
      typeof value.scheduledCheckInAt === "string") &&
    (value.scheduledCheckOutAt === undefined ||
      typeof value.scheduledCheckOutAt === "string")
  );
}

function isProposal(value: unknown): value is BookingChangeProposal {
  if (!isRecord(value)) return false;
  const packageValue = value.package;
  const stay = value.stay;
  const contact = value.contact;
  const pricing = value.pricing;
  if (
    !isRecord(packageValue) ||
    !isRecord(stay) ||
    !isRecord(contact) ||
    !isRecord(pricing) ||
    !Array.isArray(packageValue.inclusions) ||
    !packageValue.inclusions.every(
      (item) =>
        isRecord(item) &&
        typeof item.text === "string" &&
        typeof item.position === "number",
    ) ||
    !Array.isArray(packageValue.accommodationRequirements) ||
    !packageValue.accommodationRequirements.every(
      (item) =>
        isRecord(item) &&
        typeof item.accommodationTypeId === "string" &&
        typeof item.accommodationTypeName === "string" &&
        typeof item.maxGuestsPerUnit === "number" &&
        typeof item.quantity === "number",
    ) ||
    !Array.isArray(value.extras) ||
    !value.extras.every(isBookingExtraSnapshot)
  )
    return false;
  return (
    typeof packageValue.id === "string" &&
    typeof packageValue.name === "string" &&
    (packageValue.type === "DAY_TOUR" || packageValue.type === "OVERNIGHT") &&
    (packageValue.pricingMode === "PER_PERSON" ||
      packageValue.pricingMode === "FIXED") &&
    (isMoney(packageValue.basePrice) || packageValue.basePrice === null) &&
    (isMoney(packageValue.entrancePricePerGuest) ||
      packageValue.entrancePricePerGuest === null) &&
    (typeof packageValue.includedGuests === "number" ||
      packageValue.includedGuests === null) &&
    typeof stay.startDate === "string" &&
    typeof stay.endDate === "string" &&
    typeof stay.guestCount === "number" &&
    typeof stay.numberOfNights === "number" &&
    typeof contact.firstName === "string" &&
    typeof contact.lastName === "string" &&
    isNullableString(contact.email) &&
    typeof contact.phone === "string" &&
    isNullableString(value.specialRequests) &&
    hasValidVoucherPricing(pricing) &&
    typeof pricing.chargedEntranceGuestCount === "number" &&
    (pricing.breakdown === undefined ||
      isPricingBreakdown(pricing.breakdown)) &&
    isMoney(pricing.packageSubtotal) &&
    isMoney(pricing.entranceSubtotal) &&
    isMoney(pricing.extrasSubtotal) &&
    isMoney(pricing.totalAmount) &&
    (value.schedule === undefined || isSchedule(value.schedule))
  );
}

function isFeeQuote(value: unknown): value is BookingChangeFeeQuote {
  return (
    isRecord(value) &&
    value.version === 2 &&
    isMoney(value.configuredFee) &&
    isMoney(value.appliedFee) &&
    isMoney(value.refundableBeforeFee) &&
    isMoney(value.revisedCharges) &&
    isMoney(value.revisedPayable) &&
    isMoney(value.netRefund) &&
    isMoney(value.balanceDue) &&
    isMoney(value.availablePayments) &&
    isPaymentOption(value.paymentOption) &&
    (value.depositPercentage === null ||
      (typeof value.depositPercentage === "number" &&
        Number.isInteger(value.depositPercentage) &&
        value.depositPercentage >= 1 &&
        value.depositPercentage <= 100)) &&
    isMoney(value.proposedDownpayment) &&
    isMoney(value.requiredPayment) &&
    isMoney(value.paymentShortfall) &&
    isMoney(value.fullPaymentAmount) &&
    Array.isArray(value.acceptedPaymentAmounts) &&
    value.acceptedPaymentAmounts.length <= 2 &&
    value.acceptedPaymentAmounts.every(isMoney)
  );
}

function isSettlement(value: unknown): value is BookingChangeSettlement {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    isMoney(value.agreedAmount) &&
    isMoney(value.retainedFee) &&
    (value.configuredFee === undefined ||
      value.configuredFee === null ||
      isMoney(value.configuredFee)) &&
    (value.appliedFee === undefined ||
      value.appliedFee === null ||
      isMoney(value.appliedFee)) &&
    (value.waivedFee === undefined ||
      value.waivedFee === null ||
      isMoney(value.waivedFee)) &&
    isRefundTiming(value.refundTiming) &&
    isNullableString(value.refundDueAt) &&
    isMoney(value.refundedAmount) &&
    isMoney(value.remainingAmount)
  );
}

function isSubmissionEligibility(
  value: unknown,
): value is BookingSubmissionEligibility {
  return (
    isRecord(value) &&
    typeof value.canSubmit === "boolean" &&
    (value.reason === "OPEN" || value.reason === "CUTOFF_PASSED") &&
    isNullableString(value.cutoffAt) &&
    typeof value.serverNow === "string"
  );
}

function isJson(value: unknown): boolean {
  if (value === null) return true;
  if (typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  return isRecord(value) && Object.values(value).every(isJson);
}

export function parseBookingChange(value: unknown): StaffBookingChange {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.reservationId !== "string" ||
    !isKind(value.kind) ||
    !isStatus(value.status) ||
    !isSource(value.source) ||
    typeof value.bookingVersion !== "number" ||
    !Number.isInteger(value.bookingVersion) ||
    !isPaymentOption(value.paymentOption) ||
    !isRefundTiming(value.refundTiming) ||
    !(
      value.paymentRequiredAmount === null ||
      isMoney(value.paymentRequiredAmount)
    ) ||
    !(value.paymentFullAmount === null || isMoney(value.paymentFullAmount)) ||
    !isNullableString(value.paymentDueAt) ||
    !(
      value.cutoffDays === null ||
      (typeof value.cutoffDays === "number" &&
        Number.isInteger(value.cutoffDays) &&
        value.cutoffDays >= 0 &&
        value.cutoffDays <= 365)
    ) ||
    !isNullableString(value.cutoffAt) ||
    !isNullableString(value.approvedAt) ||
    !(value.proposal === null || isProposal(value.proposal)) ||
    !(
      value.feeQuote === null ||
      value.feeQuote === undefined ||
      isFeeQuote(value.feeQuote)
    ) ||
    !isNullableString(value.guestReason) ||
    !isNullableString(value.guestMessage) ||
    typeof value.createdAt !== "string" ||
    !isNullableString(value.decidedAt) ||
    !(value.settlement === null || isSettlement(value.settlement)) ||
    !isNullableString(value.internalReason) ||
    !isNullableString(value.actorUserId) ||
    !isNullableString(value.approvedByUserId) ||
    !(value.waiverReason === undefined || isNullableString(value.waiverReason))
  )
    invalidResponse();
  const settlement = value.settlement;
  return {
    ...value,
    feeQuote: value.feeQuote ?? null,
    settlement:
      settlement === null
        ? null
        : {
            ...settlement,
            configuredFee: settlement.configuredFee ?? null,
            appliedFee: settlement.appliedFee ?? null,
            waivedFee: settlement.waivedFee ?? null,
            refundTiming: settlement.refundTiming ?? null,
            refundDueAt: settlement.refundDueAt ?? null,
          },
    waiverReason: value.waiverReason ?? null,
  } as unknown as StaffBookingChange;
}

export function parseBookingChangeList(value: unknown): BookingChangeList {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    typeof value.page !== "number" ||
    typeof value.limit !== "number" ||
    typeof value.total !== "number"
  )
    invalidResponse();
  return {
    data: value.data.map(parseBookingChange),
    page: value.page,
    limit: value.limit,
    total: value.total,
  };
}

export function parseBookingChangePreview(
  value: unknown,
): BookingChangePreview {
  if (
    !isRecord(value) ||
    typeof value.previewToken !== "string" ||
    typeof value.expiresAt !== "string" ||
    typeof value.bookingVersion !== "number" ||
    !Number.isInteger(value.bookingVersion) ||
    !(value.kind === "AMENDMENT" || value.kind === "CANCELLATION") ||
    !(value.proposal === null || isProposal(value.proposal)) ||
    !isFeeQuote(value.feeQuote) ||
    !isMoney(value.maximumRefund) ||
    !isMoney(value.balanceDue) ||
    !isPaymentOption(value.paymentOption) ||
    !(
      value.depositPercentage === null ||
      (typeof value.depositPercentage === "number" &&
        Number.isInteger(value.depositPercentage) &&
        value.depositPercentage >= 1 &&
        value.depositPercentage <= 100)
    ) ||
    !isMoney(value.requiredPayment) ||
    !isMoney(value.paymentShortfall) ||
    !isMoney(value.fullPaymentAmount) ||
    !Array.isArray(value.acceptedPaymentAmounts) ||
    value.acceptedPaymentAmounts.length > 2 ||
    !value.acceptedPaymentAmounts.every(isMoney) ||
    !Array.isArray(value.refundTimingOptions) ||
    !value.refundTimingOptions.every(
      (item) => item === "NOW" || item === "CHECK_IN_DAY",
    ) ||
    !isRefundTiming(value.refundTiming) ||
    !isSubmissionEligibility(value.submissionEligibility)
  )
    invalidResponse();
  return value as unknown as BookingChangePreview;
}

export function parseBookingRevisionList(value: unknown): BookingRevisionList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  if (
    !value.data.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.reservationId === "string" &&
        typeof item.version === "number" &&
        Number.isInteger(item.version) &&
        ["INITIAL", "GUEST", "STAFF"].includes(String(item.source)) &&
        isNullableString(item.actorUserId) &&
        typeof item.reason === "string" &&
        isNullableString(item.changeId) &&
        isJson(item.before) &&
        isJson(item.after) &&
        typeof item.createdAt === "string",
    )
  )
    invalidResponse();
  return value as unknown as BookingRevisionList;
}

export async function listBookingChangeRequests(
  query: BookingChangeListQuery = {},
): Promise<BookingChangeList> {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.status) params.set("status", query.status);
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseBookingChangeList(
    await apiRequest<unknown>(`/booking-change-requests${suffix}`),
  );
}

export async function getBookingChangeRequest(
  id: string,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/booking-change-requests/${encodeURIComponent(id)}`,
    ),
  );
}

export async function approveBookingChangeRequest(
  id: string,
  input: ApproveBookingChangeInput,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/booking-change-requests/${encodeURIComponent(id)}/approve`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function rejectBookingChangeRequest(
  id: string,
  input: RejectBookingChangeInput,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/booking-change-requests/${encodeURIComponent(id)}/reject`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function recordBookingChangePayment(
  id: string,
  input: RecordPaymentInput,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/booking-change-requests/${encodeURIComponent(id)}/payment`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function previewBookingChange(
  reservationId: string,
  input: BookingChangePreviewInput,
): Promise<BookingChangePreview> {
  return parseBookingChangePreview(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/change-preview`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function amendReservation(
  reservationId: string,
  input: DirectBookingChangeInput,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/amend`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function cancelReservation(
  reservationId: string,
  input: DirectBookingChangeInput,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/cancel`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function placeRevisionHold(
  reservationId: string,
  input: BookingHoldInput,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/revision-hold`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function dismissRevisionHold(
  reservationId: string,
  changeId: string,
  input: RejectBookingChangeInput,
): Promise<StaffBookingChange> {
  return parseBookingChange(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/revision-hold/${encodeURIComponent(changeId)}/dismiss`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function listReservationRevisions(
  reservationId: string,
): Promise<BookingRevisionList> {
  return parseBookingRevisionList(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/revisions`,
    ),
  );
}
