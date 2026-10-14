import { ApiRequestError, apiRequest } from "@/lib/api";
import { hasValidReceivingAccountDetails } from "@/lib/payment-accounts/payment-accounts-api";
import type { PaymentMethod } from "@/lib/payments/types";
import type {
  RevenueDirection,
  RevenueDirectionFilter,
  RevenueSource,
  RevenueSourceFilter,
  RevenueTransaction,
  RevenueTransactionStatus,
  RevenueTransactionStatusFilter,
  RevenueTransactionsQuery,
  RevenueTransactionsResponse,
} from "./types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function paymentMethod(value: unknown): value is PaymentMethod {
  return ["CASH", "BANK_TRANSFER", "E_WALLET", "CARD", "OTHER"].includes(
    String(value),
  );
}

function source(value: unknown): value is RevenueSource {
  return ["BOOKING", "EQUIPMENT_RENTAL"].includes(String(value));
}

function sourceFilter(value: unknown): value is RevenueSourceFilter {
  return ["ALL", "BOOKING", "EQUIPMENT_RENTAL"].includes(String(value));
}

function direction(value: unknown): value is RevenueDirection {
  return ["IN", "OUT"].includes(String(value));
}

function directionFilter(value: unknown): value is RevenueDirectionFilter {
  return ["ALL", "IN", "OUT"].includes(String(value));
}

function status(value: unknown): value is RevenueTransactionStatus {
  return ["ACTIVE", "VOIDED"].includes(String(value));
}

function statusFilter(value: unknown): value is RevenueTransactionStatusFilter {
  return ["ALL", "ACTIVE", "VOIDED"].includes(String(value));
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function validPagination(
  value: unknown,
): value is RevenueTransactionsResponse["pagination"] {
  return (
    record(value) &&
    ["page", "limit", "total", "totalPages"].every(
      (key) =>
        typeof value[key] === "number" &&
        Number.isInteger(value[key]) &&
        Number(value[key]) >= (key === "page" || key === "limit" ? 1 : 0),
    )
  );
}

function validAccountDetails(value: Record<string, unknown>): boolean {
  return (
    Object.prototype.hasOwnProperty.call(value, "receivingAccountId") &&
    Object.prototype.hasOwnProperty.call(value, "receivingAccountSnapshot") &&
    hasValidReceivingAccountDetails(value)
  );
}

function transaction(value: unknown): value is RevenueTransaction {
  return (
    record(value) &&
    ["id", "reference", "paymentId", "paymentReference"].every(
      (key) => typeof value[key] === "string",
    ) &&
    direction(value.direction) &&
    typeof value.amount === "string" &&
    /^-?\d+\.\d{2}$/.test(value.amount) &&
    validDate(value.movementAt) &&
    source(value.source) &&
    paymentMethod(value.method) &&
    validAccountDetails(value) &&
    status(value.status) &&
    (value.voidedAt === null || validDate(value.voidedAt)) &&
    typeof value.includedInTotals === "boolean" &&
    nullableString(value.reservationId) &&
    nullableString(value.bookingReference) &&
    nullableString(value.equipmentRentalId) &&
    nullableString(value.rentalReference)
  );
}

function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected revenue-transactions response.",
  });
}

function parseResponse(value: unknown): RevenueTransactionsResponse {
  if (
    !record(value) ||
    value.currency !== "PHP" ||
    value.timezone !== "Asia/Manila" ||
    !validDate(value.generatedAt) ||
    !record(value.filters) ||
    !nullableString(value.filters.from) ||
    !nullableString(value.filters.to) ||
    !sourceFilter(value.filters.source) ||
    !(value.filters.method === null || paymentMethod(value.filters.method)) ||
    !directionFilter(value.direction) ||
    !statusFilter(value.status) ||
    !Array.isArray(value.data) ||
    !value.data.every(transaction) ||
    !validPagination(value.pagination)
  )
    invalid();

  return value as unknown as RevenueTransactionsResponse;
}

export async function listRevenueTransactions(
  query: RevenueTransactionsQuery = {},
): Promise<RevenueTransactionsResponse> {
  const params = new URLSearchParams();
  const supported: Record<string, string | number | undefined> = {
    from: query.from,
    to: query.to,
    source: query.source,
    method: query.method,
    direction: query.direction,
    status: query.status,
    page: query.page,
    limit: query.limit,
  };
  for (const [key, value] of Object.entries(supported)) {
    if (value !== undefined && value !== "" && value !== "ALL")
      params.set(key, String(value));
  }

  return parseResponse(
    await apiRequest<unknown>(
      `/revenue/transactions${params.size ? `?${params}` : ""}`,
    ),
  );
}
