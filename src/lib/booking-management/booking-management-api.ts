import { hasValidVoucherPricing } from "@/lib/pricing/voucher-evidence";
import { ApiRequestError, apiRequest } from "@/lib/api";
import { isPricingBreakdown } from "@/lib/pricing/pricing-breakdown";
import type {
  BookingChangeFeeQuote,
  BookingChangePreviewInput,
  BookingChangeSettlement,
  BookingChangeStatus,
} from "./types";
import type {
  BookingFeePolicy,
  BookingManagementIdentity,
  BookingManagementOtpResponse,
  BookingManagementPreview,
  BookingManagementProposal,
  BookingManagementToken,
  GuestBookingChange,
  GuestBookingChangeList,
  SubmitGuestBookingChangeInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected booking management response.",
  });
}

function isMoney(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i.test(
      value,
    )
  );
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

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isStayTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isEmail(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function isToken(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function isStatus(value: unknown): value is BookingChangeStatus {
  return (
    value === "PENDING" ||
    value === "AWAITING_CONTACT" ||
    value === "APPROVED" ||
    value === "REJECTED" ||
    value === "WITHDRAWN" ||
    value === "SUPERSEDED"
  );
}

function isSchedule(
  value: unknown,
): value is NonNullable<BookingManagementProposal["schedule"]> {
  return (
    isRecord(value) &&
    isStayTime(value.checkInTime) &&
    isStayTime(value.checkOutTime)
  );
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
    isMoney(value.unitPrice) &&
    isPositiveInteger(value.quantity) &&
    isMoney(value.subtotal) &&
    (value.effect === "NONE" || value.effect === "EARLY_CHECK_IN") &&
    (value.earlyCheckInTime === null || isStayTime(value.earlyCheckInTime))
  );
}

function isProposal(value: unknown): value is BookingManagementProposal {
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
        typeof item.position === "number" &&
        Number.isInteger(item.position),
    ) ||
    !Array.isArray(packageValue.accommodationRequirements) ||
    !packageValue.accommodationRequirements.every(
      (item) =>
        isRecord(item) &&
        isUuid(item.accommodationTypeId) &&
        typeof item.accommodationTypeName === "string" &&
        isPositiveInteger(item.maxGuestsPerUnit) &&
        isPositiveInteger(item.quantity),
    ) ||
    !Array.isArray(value.extras) ||
    !value.extras.every(isExtraSnapshot)
  )
    return false;
  return (
    isUuid(packageValue.id) &&
    typeof packageValue.name === "string" &&
    (packageValue.type === "DAY_TOUR" || packageValue.type === "OVERNIGHT") &&
    (packageValue.pricingMode === "PER_PERSON" ||
      packageValue.pricingMode === "FIXED") &&
    (isMoney(packageValue.basePrice) || packageValue.basePrice === null) &&
    (isMoney(packageValue.entrancePricePerGuest) ||
      packageValue.entrancePricePerGuest === null) &&
    (isNonNegativeInteger(packageValue.includedGuests) ||
      packageValue.includedGuests === null) &&
    isIsoDate(stay.startDate) &&
    isIsoDate(stay.endDate) &&
    isPositiveInteger(stay.guestCount) &&
    isNonNegativeInteger(stay.numberOfNights) &&
    typeof contact.firstName === "string" &&
    typeof contact.lastName === "string" &&
    (contact.email === null || isEmail(contact.email)) &&
    typeof contact.phone === "string" &&
    isNullableString(value.specialRequests) &&
    hasValidVoucherPricing(pricing) &&
    isNonNegativeInteger(pricing.chargedEntranceGuestCount) &&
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
    value.version === 1 &&
    isMoney(value.configuredFee) &&
    isMoney(value.appliedFee) &&
    isMoney(value.refundableBeforeFee) &&
    isMoney(value.revisedCharges) &&
    isMoney(value.revisedPayable) &&
    isMoney(value.netRefund) &&
    isMoney(value.balanceDue) &&
    isMoney(value.availablePayments)
  );
}

function isSettlement(value: unknown): value is BookingChangeSettlement {
  return (
    isRecord(value) &&
    isUuid(value.id) &&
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
    isMoney(value.refundedAmount) &&
    isMoney(value.remainingAmount)
  );
}

function isKind(value: unknown): value is GuestBookingChange["kind"] {
  return (
    value === "AMENDMENT" ||
    value === "CANCELLATION" ||
    value === "REVISION_HOLD"
  );
}

function isSource(value: unknown): value is GuestBookingChange["source"] {
  return value === "GUEST" || value === "STAFF";
}

function projectProposal(
  value: BookingManagementProposal,
): BookingManagementProposal {
  return {
    package: {
      id: value.package.id,
      name: value.package.name,
      type: value.package.type,
      pricingMode: value.package.pricingMode,
      basePrice: value.package.basePrice,
      additionalGuestPrice: value.package.additionalGuestPrice,
      entrancePricePerGuest: value.package.entrancePricePerGuest,
      includedGuests: value.package.includedGuests,
      inclusions: value.package.inclusions.map(({ text, position }) => ({
        text,
        position,
      })),
      accommodationRequirements: value.package.accommodationRequirements.map(
        ({
          accommodationTypeId,
          accommodationTypeName,
          maxGuestsPerUnit,
          quantity,
        }) => ({
          accommodationTypeId,
          accommodationTypeName,
          maxGuestsPerUnit,
          quantity,
        }),
      ),
    },
    stay: {
      startDate: value.stay.startDate,
      endDate: value.stay.endDate,
      guestCount: value.stay.guestCount,
      numberOfNights: value.stay.numberOfNights,
    },
    contact: {
      firstName: value.contact.firstName,
      lastName: value.contact.lastName,
      email: value.contact.email,
      phone: value.contact.phone,
    },
    specialRequests: value.specialRequests,
    extras: value.extras.map(
      ({
        id,
        name,
        pricingMode,
        unitPrice,
        quantity,
        subtotal,
        effect,
        earlyCheckInTime,
      }) => ({
        id,
        name,
        pricingMode,
        unitPrice,
        quantity,
        subtotal,
        effect,
        earlyCheckInTime,
      }),
    ),
    pricing: {
      voucher: value.pricing.voucher,
      discountAmount: value.pricing.discountAmount,
      discountAllocations: value.pricing.discountAllocations,
      ...(value.pricing.breakdown !== undefined
        ? { breakdown: value.pricing.breakdown }
        : {}),
      chargedEntranceGuestCount: value.pricing.chargedEntranceGuestCount,
      chargedAdditionalGuestCount: value.pricing.chargedAdditionalGuestCount,
      packageSubtotal: value.pricing.packageSubtotal,
      entranceSubtotal: value.pricing.entranceSubtotal,
      additionalGuestSubtotal: value.pricing.additionalGuestSubtotal,
      extrasSubtotal: value.pricing.extrasSubtotal,
      totalAmount: value.pricing.totalAmount,
    },
    ...(value.schedule
      ? {
          schedule: {
            checkInTime: value.schedule.checkInTime,
            checkOutTime: value.schedule.checkOutTime,
          },
        }
      : {}),
  };
}

function projectFeeQuote(value: BookingChangeFeeQuote): BookingChangeFeeQuote {
  return {
    version: value.version,
    configuredFee: value.configuredFee,
    appliedFee: value.appliedFee,
    refundableBeforeFee: value.refundableBeforeFee,
    revisedCharges: value.revisedCharges,
    revisedPayable: value.revisedPayable,
    netRefund: value.netRefund,
    balanceDue: value.balanceDue,
    availablePayments: value.availablePayments,
  };
}

function projectSettlement(
  value: BookingChangeSettlement,
): BookingChangeSettlement {
  return {
    id: value.id,
    agreedAmount: value.agreedAmount,
    retainedFee: value.retainedFee,
    configuredFee: value.configuredFee ?? null,
    appliedFee: value.appliedFee ?? null,
    waivedFee: value.waivedFee ?? null,
    refundedAmount: value.refundedAmount,
    remainingAmount: value.remainingAmount,
  };
}

function parseGuestBookingChange(value: unknown): GuestBookingChange {
  if (
    !isRecord(value) ||
    !isUuid(value.id) ||
    !isUuid(value.reservationId) ||
    !isKind(value.kind) ||
    !isStatus(value.status) ||
    !isSource(value.source) ||
    !isNonNegativeInteger(value.bookingVersion) ||
    !(value.proposal === null || isProposal(value.proposal)) ||
    !(
      value.feeQuote === null ||
      value.feeQuote === undefined ||
      isFeeQuote(value.feeQuote)
    ) ||
    !isNullableString(value.guestReason) ||
    !isNullableString(value.guestMessage) ||
    !isIsoDateTime(value.createdAt) ||
    !(value.decidedAt === null || isIsoDateTime(value.decidedAt)) ||
    !(value.settlement === null || isSettlement(value.settlement))
  )
    invalidResponse();

  const settlement = value.settlement;
  return {
    id: value.id,
    reservationId: value.reservationId,
    kind: value.kind,
    status: value.status,
    source: value.source,
    bookingVersion: value.bookingVersion,
    proposal: value.proposal ? projectProposal(value.proposal) : null,
    feeQuote: value.feeQuote ? projectFeeQuote(value.feeQuote) : null,
    guestReason: value.guestReason,
    guestMessage: value.guestMessage,
    createdAt: value.createdAt,
    decidedAt: value.decidedAt,
    settlement: settlement === null ? null : projectSettlement(settlement),
  };
}

function parseGuestBookingChangeList(value: unknown): GuestBookingChangeList {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isPositiveInteger(value.page) ||
    !isPositiveInteger(value.limit) ||
    !isNonNegativeInteger(value.total)
  )
    invalidResponse();
  return {
    data: value.data.map(parseGuestBookingChange),
    page: value.page,
    limit: value.limit,
    total: value.total,
  };
}

function parseOtpResponse(value: unknown): BookingManagementOtpResponse {
  if (!isRecord(value) || typeof value.message !== "string") invalidResponse();
  return { message: value.message };
}

function parseManagementToken(value: unknown): BookingManagementToken {
  if (
    !isRecord(value) ||
    !isToken(value.managementToken) ||
    !isIsoDateTime(value.expiresAt)
  )
    invalidResponse();
  return {
    managementToken: value.managementToken,
    expiresAt: value.expiresAt,
  };
}

function parseFeePolicy(value: unknown): BookingFeePolicy {
  if (
    !isRecord(value) ||
    value.currency !== "PHP" ||
    !isMoney(value.bookingChangeFee) ||
    !isMoney(value.bookingCancellationFee) ||
    value.approvalRequired !== true
  )
    invalidResponse();
  return {
    currency: "PHP",
    bookingChangeFee: value.bookingChangeFee,
    bookingCancellationFee: value.bookingCancellationFee,
    approvalRequired: true,
  };
}

function parsePreview(value: unknown): BookingManagementPreview {
  if (
    !isRecord(value) ||
    !isToken(value.previewToken) ||
    !isIsoDateTime(value.expiresAt) ||
    !isNonNegativeInteger(value.bookingVersion) ||
    !(value.kind === "AMENDMENT" || value.kind === "CANCELLATION") ||
    !(value.proposal === null || isProposal(value.proposal)) ||
    !isFeeQuote(value.feeQuote) ||
    !isMoney(value.maximumRefund) ||
    !isMoney(value.balanceDue)
  )
    invalidResponse();
  return {
    previewToken: value.previewToken,
    expiresAt: value.expiresAt,
    bookingVersion: value.bookingVersion,
    kind: value.kind,
    proposal: value.proposal ? projectProposal(value.proposal) : null,
    feeQuote: projectFeeQuote(value.feeQuote),
    maximumRefund: value.maximumRefund,
    balanceDue: value.balanceDue,
  };
}

function managementHeaders(token: string): Headers {
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${token}`);
  return headers;
}

async function managementRequest<T>(
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  return apiRequest<T>(path, {
    ...init,
    authenticated: false,
    retryOnUnauthorized: false,
    headers: managementHeaders(token),
  });
}

function identityBody(input: BookingManagementIdentity) {
  return JSON.stringify({
    bookingReference: input.bookingReference.trim().toUpperCase(),
    email: input.email.trim().toLowerCase(),
  });
}

export async function requestBookingManagementOtp(
  input: BookingManagementIdentity,
): Promise<BookingManagementOtpResponse> {
  return parseOtpResponse(
    await apiRequest<unknown>("/public/booking-management/otp", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: identityBody(input),
    }),
  );
}

export async function verifyBookingManagementOtp(
  input: BookingManagementIdentity & { otp: string },
): Promise<BookingManagementToken> {
  return parseManagementToken(
    await apiRequest<unknown>("/public/booking-management/otp/verify", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: JSON.stringify({
        bookingReference: input.bookingReference.trim().toUpperCase(),
        email: input.email.trim().toLowerCase(),
        otp: input.otp.trim(),
      }),
    }),
  );
}

export async function getBookingFeePolicy(
  managementToken: string,
): Promise<BookingFeePolicy> {
  return parseFeePolicy(
    await managementRequest(
      managementToken,
      "/public/booking-management/fee-policy",
    ),
  );
}

export async function previewGuestBookingChange(
  managementToken: string,
  input: BookingChangePreviewInput,
): Promise<BookingManagementPreview> {
  return parsePreview(
    await managementRequest(
      managementToken,
      "/public/booking-management/preview",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),
  );
}

export async function submitGuestBookingChange(
  managementToken: string,
  input: SubmitGuestBookingChangeInput,
): Promise<GuestBookingChange> {
  return parseGuestBookingChange(
    await managementRequest(
      managementToken,
      "/public/booking-management/requests",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),
  );
}

export async function listGuestBookingChanges(
  managementToken: string,
  query: { page?: number; limit?: number } = {},
): Promise<GuestBookingChangeList> {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseGuestBookingChangeList(
    await managementRequest(
      managementToken,
      `/public/booking-management/requests${suffix}`,
    ),
  );
}

export async function withdrawGuestBookingChange(
  managementToken: string,
  id: string,
): Promise<GuestBookingChange> {
  return parseGuestBookingChange(
    await managementRequest(
      managementToken,
      `/public/booking-management/requests/${encodeURIComponent(id)}/withdraw`,
      { method: "POST" },
    ),
  );
}
