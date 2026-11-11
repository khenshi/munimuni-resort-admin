import { ApiRequestError, apiRequest } from "@/lib/api";
import {
  hasValidReceivingAccountDetails,
  normalizeReceivingAccountDetails,
} from "@/lib/payment-accounts/payment-accounts-api";
import { formatMoneyInput, paymentFields } from "@/lib/payments/payment-rules";
import type {
  EquipmentRental,
  IssueRentalInput,
  RentalAvailability,
  RentalList,
  RentalPaymentMethod,
  RentalStatus,
} from "./types";
import type { EquipmentAssetCondition } from "@/lib/equipment/types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected equipment-rental response.",
  });
}
function rental(value: unknown): EquipmentRental {
  if (
    !record(value) ||
    !record(value.paymentSummary) ||
    !Array.isArray(value.charges) ||
    !Array.isArray(value.payments) ||
    !Array.isArray(value.equipmentAssetIds)
  )
    invalid();
  if (
    typeof value.id !== "string" ||
    typeof value.reference !== "string" ||
    typeof value.reservationId !== "string" ||
    typeof value.equipmentTypeId !== "string" ||
    typeof value.equipmentTypeName !== "string" ||
    !["INDIVIDUAL", "QUANTITY"].includes(String(value.trackingMode)) ||
    typeof value.quantity !== "number" ||
    typeof value.returnedQuantity !== "number" ||
    !["ISSUED", "RETURNED"].includes(String(value.status)) ||
    typeof value.issuedAt !== "string" ||
    typeof value.dueAt !== "string" ||
    !(typeof value.returnedAt === "string" || value.returnedAt === null) ||
    typeof value.paymentSummary.chargedAmount !== "string" ||
    typeof value.paymentSummary.paidAmount !== "string" ||
    typeof value.paymentSummary.balanceDue !== "string" ||
    !value.payments.every(
      (payment) => record(payment) && hasValidReceivingAccountDetails(payment),
    )
  )
    invalid();
  return {
    ...value,
    payments: value.payments.map((payment) => ({
      ...payment,
      ...normalizeReceivingAccountDetails(payment),
    })),
  } as unknown as EquipmentRental;
}
function query(values: Record<string, unknown>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return params.size ? `?${params}` : "";
}
export async function listRentals(
  input: {
    status?: RentalStatus;
    overdue?: boolean;
    reservationId?: string;
    equipmentTypeId?: string;
    search?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  } = {},
): Promise<RentalList> {
  const value = await apiRequest<unknown>(`/equipment-rentals${query(input)}`);
  const pagination = record(value) ? value.pagination : null;
  if (
    !record(value) ||
    !Array.isArray(value.data) ||
    !record(pagination) ||
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof pagination[key] === "number",
    )
  )
    invalid();
  return {
    data: value.data.map(rental),
    pagination: pagination as unknown as RentalList["pagination"],
  };
}
export async function getRental(id: string) {
  return rental(
    await apiRequest<unknown>(`/equipment-rentals/${encodeURIComponent(id)}`),
  );
}
export async function getRentalAvailability(
  id: string,
): Promise<RentalAvailability> {
  const value = await apiRequest<unknown>(
    `/equipment-rentals/availability/${encodeURIComponent(id)}`,
  );
  if (
    !record(value) ||
    typeof value.equipmentTypeId !== "string" ||
    typeof value.evaluatedAt !== "string" ||
    value.timezone !== "Asia/Manila" ||
    typeof value.withinOperatingHours !== "boolean" ||
    typeof value.rentable !== "boolean" ||
    !["INDIVIDUAL", "QUANTITY"].includes(String(value.trackingMode)) ||
    typeof value.availableQuantity !== "number" ||
    !(value.rate === null || record(value.rate))
  )
    invalid();
  return value as unknown as RentalAvailability;
}
export async function issueRental(input: IssueRentalInput) {
  const { payment, ...rentalInput } = input;
  return rental(
    await apiRequest<unknown>("/equipment-rentals", {
      method: "POST",
      body: JSON.stringify({
        ...rentalInput,
        payment: {
          amount: formatMoneyInput(payment.amount),
          ...paymentFields(payment),
        },
      }),
    }),
  );
}
export async function returnRental(
  id: string,
  input: {
    assetConditions?: Array<{
      equipmentAssetId: string;
      condition: EquipmentAssetCondition;
    }>;
    damagedQuantity?: number;
    note?: string | null;
    idempotencyKey: string;
  },
) {
  return mutate(id, "return", input);
}
export async function addRentalCharge(
  id: string,
  input: { amount: string; reason: string; idempotencyKey: string },
) {
  return mutate(id, "charges", {
    ...input,
    amount: formatMoneyInput(input.amount),
  });
}
export async function recordRentalPayment(
  id: string,
  input: {
    amount: string;
    method: RentalPaymentMethod;
    paymentAccountId?: string;
    externalReference?: string | null;
    idempotencyKey: string;
  },
) {
  const { paymentAccountId, externalReference, ...rest } = input;
  return mutate(id, "payments", {
    ...rest,
    amount: formatMoneyInput(input.amount),
    ...paymentFields({
      method: input.method,
      paymentAccountId,
      externalReference,
    }),
  });
}
export async function voidRentalPayment(
  id: string,
  paymentId: string,
  input: { reason: string; idempotencyKey: string },
) {
  return rental(
    await apiRequest<unknown>(
      `/equipment-rentals/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}/void`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}
export async function extendRental(
  id: string,
  input: {
    blocks: number;
    expectedDueAt: string;
    expectedRate: RentalAvailability["rate"];
    payment: {
      amount: string;
      method: RentalPaymentMethod;
      paymentAccountId?: string;
      externalReference?: string | null;
    };
    idempotencyKey: string;
  },
) {
  return mutate(id, "extensions", {
    ...input,
    payment: {
      amount: formatMoneyInput(input.payment.amount),
      ...paymentFields(input.payment),
    },
  });
}
async function mutate(id: string, action: string, input: unknown) {
  return rental(
    await apiRequest<unknown>(
      `/equipment-rentals/${encodeURIComponent(id)}/${action}`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}
