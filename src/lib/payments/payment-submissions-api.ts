import { filterReviewList } from "./filter-review-list";
import { ApiRequestError, apiRequest } from "@/lib/api";
import {
  hasValidReceivingAccountDetails,
  normalizeReceivingAccountDetails,
} from "@/lib/payment-accounts/payment-accounts-api";
import type {
  PaymentMethod,
  PaymentSubmissionList,
  PaymentSubmissionListQuery,
  PaymentSubmissionPurpose,
  PaymentSubmissionStatus,
  StaffPaymentSubmission,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}
function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected payment-proof response.",
  });
}
function isMethod(value: unknown): value is PaymentMethod {
  return ["CASH", "BANK_TRANSFER", "E_WALLET", "CARD", "OTHER"].includes(
    String(value),
  );
}
function isStatus(value: unknown): value is PaymentSubmissionStatus {
  return ["PENDING", "APPROVED", "REJECTED", "SUPERSEDED"].includes(
    String(value),
  );
}
function isPurpose(value: unknown): value is PaymentSubmissionPurpose {
  return [
    "RESERVATION_INITIAL",
    "RESERVATION_BALANCE",
    "RESERVATION_ADDITIONAL",
    "EQUIPMENT_RENTAL",
  ].includes(String(value));
}

function parseSubmission(value: unknown): StaffPaymentSubmission {
  if (
    !isRecord(value) ||
    !isRecord(value.proof) ||
    !isRecord(value.reservation)
  )
    invalidResponse();
  const reviewer = value.reviewedBy;
  const validReviewer =
    reviewer === null ||
    (isRecord(reviewer) &&
      typeof reviewer.id === "string" &&
      typeof reviewer.firstName === "string" &&
      typeof reviewer.lastName === "string" &&
      typeof reviewer.email === "string");
  const valid =
    typeof value.id === "string" &&
    nullableString(value.bookingChangeId) &&
    (value.purpose === undefined || isPurpose(value.purpose)) &&
    typeof value.amount === "string" &&
    (value.method === null || isMethod(value.method)) &&
    hasValidReceivingAccountDetails(value) &&
    nullableString(value.externalReference) &&
    isStatus(value.status) &&
    typeof value.submittedAt === "string" &&
    nullableString(value.reviewedAt) &&
    nullableString(value.rejectionReason) &&
    typeof value.proof.url === "string" &&
    typeof value.proof.expiresAt === "string" &&
    typeof value.reservation.id === "string" &&
    typeof value.reservation.bookingReference === "string" &&
    typeof value.reservation.contactName === "string" &&
    nullableString(value.reservation.contactEmail) &&
    typeof value.reservation.totalAmount === "string" &&
    typeof value.reservation.requiredDepositAmount === "string" &&
    validReviewer &&
    nullableString(value.paymentId);
  if (!valid) invalidResponse();
  return {
    ...value,
    ...normalizeReceivingAccountDetails(value),
  } as unknown as StaffPaymentSubmission;
}

function parseList(value: unknown): PaymentSubmissionList {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination)
  )
    invalidResponse();
  const pagination = value.pagination;
  if (
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof pagination[key] === "number",
    )
  )
    invalidResponse();
  return {
    data: value.data.map(parseSubmission),
    pagination: pagination as unknown as PaymentSubmissionList["pagination"],
  };
}

export async function listPaymentSubmissions(
  query: PaymentSubmissionListQuery = {},
): Promise<PaymentSubmissionList> {
  return filterReviewList(
    query,
    ["PENDING", "APPROVED", "REJECTED", "SUPERSEDED"],
    async (status, page, limit) => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (status) params.set("status", status);
      return parseList(
        await apiRequest<unknown>(`/payment-submissions?${params}`),
      );
    },
    (item) => [
      item.reservation.bookingReference,
      item.reservation.contactName,
      item.reservation.contactEmail,
      item.externalReference,
      item.bookingChangeId,
    ],
  );
}
export async function getPaymentSubmission(
  id: string,
): Promise<StaffPaymentSubmission> {
  return parseSubmission(
    await apiRequest<unknown>(`/payment-submissions/${encodeURIComponent(id)}`),
  );
}
export async function approvePaymentSubmission(
  id: string,
  paymentAccountId: string,
): Promise<StaffPaymentSubmission> {
  return parseSubmission(
    await apiRequest<unknown>(
      `/payment-submissions/${encodeURIComponent(id)}/approve`,
      { method: "POST", body: JSON.stringify({ paymentAccountId }) },
    ),
  );
}
export async function rejectPaymentSubmission(
  id: string,
  reason: string,
): Promise<StaffPaymentSubmission> {
  return parseSubmission(
    await apiRequest<unknown>(
      `/payment-submissions/${encodeURIComponent(id)}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ reason }),
      },
    ),
  );
}
