import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  PublicPaymentSubmission,
  PublicPaymentSubmissionList,
  PublicPaymentSubmissionMethod,
  PublicPaymentSubmissionPurpose,
  PublicPaymentSubmissionStatus,
  SubmitRemainingBalanceProofInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected payment-proof response.",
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
  return typeof value === "string" && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
}

function isPositiveMoney(value: unknown): value is string {
  return isMoney(value) && value !== "0.00";
}

function isIsoDateTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = value.match(
    /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?Z$/,
  );
  if (!match) return false;
  const date = new Date(`${match[1]}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === match[1] &&
    Number.isFinite(Date.parse(value))
  );
}

function isUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return Boolean(url.protocol && url.hostname);
  } catch {
    return false;
  }
}

function isMethod(value: unknown): value is PublicPaymentSubmissionMethod {
  return (
    value === "CASH" ||
    value === "BANK_TRANSFER" ||
    value === "E_WALLET" ||
    value === "CARD" ||
    value === "OTHER"
  );
}

function isPurpose(value: unknown): value is PublicPaymentSubmissionPurpose {
  return (
    value === "RESERVATION_INITIAL" ||
    value === "RESERVATION_BALANCE" ||
    value === "RESERVATION_ADDITIONAL" ||
    value === "EQUIPMENT_RENTAL"
  );
}

function isStatus(value: unknown): value is PublicPaymentSubmissionStatus {
  return (
    value === "PENDING" ||
    value === "APPROVED" ||
    value === "REJECTED" ||
    value === "SUPERSEDED"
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

function parseSubmission(value: unknown): PublicPaymentSubmission {
  if (!isRecord(value) || !isRecord(value.proof)) invalidResponse();
  if (
    !isUuid(value.id) ||
    !isPositiveMoney(value.amount) ||
    !(value.purpose === undefined || isPurpose(value.purpose)) ||
    !(value.method === null || isMethod(value.method)) ||
    !(
      value.externalReference === null ||
      typeof value.externalReference === "string"
    ) ||
    !isStatus(value.status) ||
    !isIsoDateTime(value.submittedAt) ||
    !(value.reviewedAt === null || isIsoDateTime(value.reviewedAt)) ||
    !(
      value.rejectionReason === null ||
      typeof value.rejectionReason === "string"
    ) ||
    !isUrl(value.proof.url) ||
    !isIsoDateTime(value.proof.expiresAt)
  )
    invalidResponse();

  return {
    id: value.id,
    amount: value.amount,
    purpose: value.purpose,
    method: value.method,
    externalReference: value.externalReference,
    status: value.status,
    submittedAt: value.submittedAt,
    reviewedAt: value.reviewedAt,
    rejectionReason: value.rejectionReason,
    proof: { url: value.proof.url, expiresAt: value.proof.expiresAt },
  };
}

function parseSubmissionList(value: unknown): PublicPaymentSubmissionList {
  if (!isRecord(value) || !Array.isArray(value.submissions)) invalidResponse();
  return { submissions: value.submissions.map(parseSubmission) };
}

function normalizeIdentity(input: { bookingReference: string; email: string }) {
  return {
    bookingReference: input.bookingReference.trim().toUpperCase(),
    email: input.email.trim().toLowerCase(),
  };
}

export async function submitRemainingBalancePaymentProof(
  input: SubmitRemainingBalanceProofInput,
): Promise<PublicPaymentSubmission> {
  const identity = normalizeIdentity(input);
  const externalReference = input.externalReference.trim();
  if (
    !isBookingReference(identity.bookingReference) ||
    !isEmail(identity.email)
  )
    throw new ApiRequestError({
      status: 400,
      message: "Enter a valid booking reference and contact email.",
    });
  if (!isPositiveMoney(input.amount))
    throw new ApiRequestError({
      status: 400,
      message: "Enter the current balance as a positive decimal amount.",
    });
  if (!externalReference || externalReference.length > 150)
    throw new ApiRequestError({
      status: 400,
      message: "Enter a payment reference of 1–150 characters.",
    });
  if (!isUuid(input.idempotencyKey))
    throw new ApiRequestError({
      status: 400,
      message: "A valid retry identity is required.",
    });
  const form = new FormData();
  form.set("file", input.file);
  form.set("bookingReference", identity.bookingReference);
  form.set("email", identity.email);
  form.set("amount", input.amount);
  form.set("externalReference", externalReference);
  form.set("idempotencyKey", input.idempotencyKey);
  return parseSubmission(
    await apiRequest<unknown>("/public/reservations/payment-submissions", {
      method: "POST",
      authenticated: false,
      retryOnUnauthorized: false,
      body: form,
    }),
  );
}

export async function lookupRemainingBalancePaymentProofs(
  bookingReference: string,
): Promise<PublicPaymentSubmissionList> {
  const normalizedReference = bookingReference.trim().toUpperCase();
  if (!isBookingReference(normalizedReference))
    throw new ApiRequestError({
      status: 400,
      message: "Enter a valid booking reference.",
    });
  return parseSubmissionList(
    await apiRequest<unknown>(
      "/public/reservations/payment-submissions/lookup",
      {
        method: "POST",
        authenticated: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({ bookingReference: normalizedReference }),
      },
    ),
  );
}
