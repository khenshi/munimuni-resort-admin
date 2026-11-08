import { ApiRequestError, apiRequest } from "@/lib/api";
import {
  hasValidPayoutAccountDetails,
  hasValidReceivingAccountDetails,
  normalizePayoutAccountDetails,
  normalizeReceivingAccountDetails,
} from "@/lib/payment-accounts/payment-accounts-api";
import {
  formatMoneyInput,
  paymentFields,
  paymentRuleErrors,
} from "@/lib/payments/payment-rules";
import { parseReservation } from "@/lib/reservations/reservations-api";
import { parseStaffCheckoutHold } from "./checkout-holds-api";
import type {
  CompleteStaffCheckoutHoldInput,
  StaffCheckoutHold,
  StaffCheckoutHoldCompletion,
  StartStaffCheckoutHoldInput,
} from "./staff-checkout-holds-types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected staff checkout response.",
  });
}

function money(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
}

function method(value: unknown): boolean {
  return ["CASH", "BANK_TRANSFER", "E_WALLET", "CARD", "OTHER"].includes(
    String(value),
  );
}

function nullableString(value: unknown): boolean {
  return value === null || typeof value === "string";
}

function staff(value: unknown): boolean {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.firstName === "string" &&
    typeof value.lastName === "string" &&
    typeof value.email === "string"
  );
}

function refund(value: unknown): boolean {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.reference === "string" &&
    money(value.amount) &&
    method(value.method) &&
    hasValidPayoutAccountDetails(value) &&
    nullableString(value.externalReference) &&
    typeof value.reason === "string" &&
    (value.settlementId === undefined ||
      value.settlementId === null ||
      typeof value.settlementId === "string") &&
    (value.hasEvidence === undefined ||
      typeof value.hasEvidence === "boolean") &&
    typeof value.refundedAt === "string" &&
    staff(value.recordedBy) &&
    typeof value.createdAt === "string" &&
    nullableString(value.voidedAt) &&
    nullableString(value.voidReason) &&
    (value.voidedBy === null || staff(value.voidedBy))
  );
}

function paymentSummary(value: unknown): boolean {
  return (
    record(value) &&
    money(value.paidAmount) &&
    money(value.refundedAmount) &&
    money(value.netPaidAmount) &&
    money(value.balanceDue) &&
    ["UNPAID", "PARTIALLY_PAID", "PAID", "REFUNDED"].includes(
      String(value.state),
    )
  );
}

function payment(value: unknown): boolean {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.reference === "string" &&
    money(value.amount) &&
    method(value.method) &&
    hasValidReceivingAccountDetails(value) &&
    nullableString(value.externalReference) &&
    nullableString(value.note) &&
    typeof value.receivedAt === "string" &&
    staff(value.recordedBy) &&
    Array.isArray(value.refunds) &&
    value.refunds.every(refund) &&
    typeof value.createdAt === "string" &&
    nullableString(value.voidedAt) &&
    nullableString(value.voidReason) &&
    (value.voidedBy === null || staff(value.voidedBy))
  );
}

function parseCompletion(value: unknown): StaffCheckoutHoldCompletion {
  if (
    !record(value) ||
    !record(value.payment) ||
    !payment(value.payment.payment) ||
    !paymentSummary(value.payment.paymentSummary)
  )
    invalidResponse();

  const paymentValue = value.payment as StaffCheckoutHoldCompletion["payment"];
  return {
    reservation: parseReservation(value.reservation),
    payment: {
      ...paymentValue,
      payment: {
        ...paymentValue.payment,
        ...normalizeReceivingAccountDetails(paymentValue.payment),
        refunds: paymentValue.payment.refunds.map((item) => ({
          ...item,
          ...normalizePayoutAccountDetails(item),
        })),
      },
    },
  };
}

export async function createStaffCheckoutHold(
  input: StartStaffCheckoutHoldInput,
): Promise<StaffCheckoutHold> {
  return parseStaffCheckoutHold(
    await apiRequest<unknown>("/checkout-holds/staff", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function getStaffCheckoutHold(
  reference: string,
): Promise<StaffCheckoutHold> {
  return parseStaffCheckoutHold(
    await apiRequest<unknown>(
      `/checkout-holds/staff/${encodeURIComponent(reference.trim().toUpperCase())}`,
    ),
  );
}

export async function completeStaffCheckoutHold(
  input: CompleteStaffCheckoutHoldInput,
): Promise<StaffCheckoutHoldCompletion> {
  const errors = paymentRuleErrors({
    method: input.method,
    paymentAccountId: input.paymentAccountId,
    externalReference: input.externalReference,
    proofRequired: true,
    hasProof: !!input.file,
  });
  if (Object.keys(errors).length) {
    throw new ApiRequestError({
      status: 400,
      message: Object.values(errors)[0],
    });
  }
  const externalReference = input.externalReference?.trim() ?? "";
  if (
    input.method !== "CASH" &&
    (!externalReference || externalReference.length > 150)
  ) {
    throw new ApiRequestError({
      status: 400,
      message: "Enter a payment reference of 1–150 characters.",
    });
  }
  const form = new FormData();
  form.set("amount", formatMoneyInput(input.amount));
  const fields = paymentFields(input);
  form.set("method", fields.method);
  if (fields.paymentAccountId)
    form.set("paymentAccountId", fields.paymentAccountId);
  if (fields.externalReference)
    form.set("externalReference", fields.externalReference);
  form.set("idempotencyKey", input.idempotencyKey);
  if (input.file && input.method !== "CASH") form.set("file", input.file);
  return parseCompletion(
    await apiRequest<unknown>(
      `/checkout-holds/staff/${encodeURIComponent(input.reference.trim().toUpperCase())}/complete`,
      { method: "POST", body: form },
    ),
  );
}
