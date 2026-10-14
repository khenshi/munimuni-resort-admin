import { ApiRequestError, apiRequest } from "@/lib/api";
import {
  hasValidReceivingAccountDetails,
  normalizeReceivingAccountDetails,
} from "@/lib/payment-accounts/payment-accounts-api";
import type { PaymentSummary } from "@/lib/reservations/types";
import type {
  LedgerPayment,
  PaymentLedgerList,
  PaymentLedgerListQuery,
  PaymentLedger,
  PaymentMethod,
  PaymentRefund,
  PaymentStaffIdentity,
  RecordPaymentInput,
  RecordRefundInput,
} from "./types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nullable(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}
function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected payment-history response.",
  });
}
function method(value: unknown): value is PaymentMethod {
  return ["CASH", "BANK_TRANSFER", "E_WALLET", "CARD", "OTHER"].includes(
    String(value),
  );
}
function staff(value: unknown): value is PaymentStaffIdentity {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.firstName === "string" &&
    typeof value.lastName === "string" &&
    typeof value.email === "string"
  );
}
function summary(value: unknown): value is PaymentSummary {
  return (
    record(value) &&
    typeof value.paidAmount === "string" &&
    typeof value.refundedAmount === "string" &&
    typeof value.netPaidAmount === "string" &&
    typeof value.balanceDue === "string" &&
    ["UNPAID", "PARTIALLY_PAID", "PAID", "REFUNDED"].includes(
      String(value.state),
    )
  );
}
function refund(value: unknown): value is PaymentRefund {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.reference === "string" &&
    typeof value.amount === "string" &&
    method(value.method) &&
    nullable(value.externalReference) &&
    typeof value.reason === "string" &&
    typeof value.refundedAt === "string" &&
    staff(value.recordedBy) &&
    typeof value.createdAt === "string" &&
    nullable(value.voidedAt) &&
    nullable(value.voidReason) &&
    (value.voidedBy === null || staff(value.voidedBy))
  );
}
function payment(value: unknown): value is LedgerPayment {
  return (
    record(value) &&
    hasValidReceivingAccountDetails(value) &&
    typeof value.id === "string" &&
    typeof value.reference === "string" &&
    typeof value.amount === "string" &&
    method(value.method) &&
    nullable(value.externalReference) &&
    nullable(value.note) &&
    typeof value.receivedAt === "string" &&
    staff(value.recordedBy) &&
    Array.isArray(value.refunds) &&
    value.refunds.every(refund) &&
    typeof value.createdAt === "string" &&
    nullable(value.voidedAt) &&
    nullable(value.voidReason) &&
    (value.voidedBy === null || staff(value.voidedBy))
  );
}
function parseLedger(value: unknown): PaymentLedger {
  if (
    !record(value) ||
    !record(value.reservation) ||
    !summary(value.paymentSummary) ||
    !Array.isArray(value.payments) ||
    !value.payments.every(payment) ||
    typeof value.reservation.id !== "string" ||
    typeof value.reservation.bookingReference !== "string" ||
    typeof value.reservation.totalAmount !== "string"
  )
    invalid();
  return {
    ...value,
    payments: value.payments.map((entry) => ({
      ...entry,
      ...normalizeReceivingAccountDetails(entry),
    })),
  } as unknown as PaymentLedger;
}

export async function getPaymentHistory(
  reservationId: string,
): Promise<PaymentLedger> {
  return parseLedger(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/payments`,
    ),
  );
}
export async function recordPayment(
  reservationId: string,
  input: RecordPaymentInput,
): Promise<void> {
  await apiRequest<unknown>(
    `/reservations/${encodeURIComponent(reservationId)}/payments`,
    { method: "POST", body: JSON.stringify(input) },
  );
}
export async function recordRefund(
  paymentId: string,
  input: RecordRefundInput,
): Promise<void> {
  await apiRequest<unknown>(
    `/payments/${encodeURIComponent(paymentId)}/refunds`,
    { method: "POST", body: JSON.stringify(input) },
  );
}
export async function voidPayment(
  paymentId: string,
  reason: string,
): Promise<void> {
  await apiRequest<unknown>(`/payments/${encodeURIComponent(paymentId)}/void`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}
export async function voidRefund(
  refundId: string,
  reason: string,
): Promise<void> {
  await apiRequest<unknown>(
    `/payment-refunds/${encodeURIComponent(refundId)}/void`,
    { method: "POST", body: JSON.stringify({ reason }) },
  );
}

export async function listPaymentLedger(
  query: PaymentLedgerListQuery = {},
): Promise<PaymentLedgerList> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value !== undefined && value !== "") params.set(key, String(value));
  const value = await apiRequest<unknown>(
    `/payments${params.size ? `?${params}` : ""}`,
  );
  if (!record(value) || !Array.isArray(value.data) || !record(value.pagination))
    invalid();
  const p = value.pagination;
  if (
    !["page", "limit", "total", "totalPages"].every(
      (key) =>
        typeof p[key] === "number" &&
        Number.isInteger(p[key]) &&
        Number(p[key]) >= (key === "page" || key === "limit" ? 1 : 0),
    )
  )
    invalid();
  if (
    !value.data.every(
      (entry) =>
        record(entry) &&
        ["id", "paymentId", "reference", "recordedBy"].every(
          (key) => typeof entry[key] === "string",
        ) &&
        typeof entry.amount === "string" &&
        /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(entry.amount) &&
        method(entry.method) &&
        ["PAYMENT", "REFUND"].includes(String(entry.kind)) &&
        [
          "RESERVATION_INITIAL",
          "RESERVATION_BALANCE",
          "RESERVATION_ADDITIONAL",
          "EQUIPMENT_RENTAL",
        ].includes(String(entry.purpose)) &&
        typeof entry.occurredAt === "string" &&
        Number.isFinite(Date.parse(entry.occurredAt)) &&
        [
          "note",
          "externalReference",
          "voidReason",
          "reservationId",
          "bookingReference",
          "contactName",
        ].every((key) => nullable(entry[key])) &&
        (entry.voidedAt === null ||
          (typeof entry.voidedAt === "string" &&
            Number.isFinite(Date.parse(entry.voidedAt)))),
    )
  )
    invalid();
  return value as unknown as PaymentLedgerList;
}
