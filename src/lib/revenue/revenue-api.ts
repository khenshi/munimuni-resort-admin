import { ApiRequestError, apiRequest } from "@/lib/api";
import { hasValidReceivingAccountDetails } from "@/lib/payment-accounts/payment-accounts-api";
import type { PaymentMethod } from "@/lib/payments/types";
import type {
  RevenueDirection,
  RevenueDirectionFilter,
  RevenueRangeQuery,
  RevenueSalesQuery,
  RevenueSalesResponse,
  RevenueSource,
  RevenueSourceFilter,
  RevenueSummaryResponse,
  RevenueTransaction,
  RevenueTransactionStatus,
  RevenueTransactionStatusFilter,
  RevenueTrendsQuery,
  RevenueTrendsResponse,
  RevenueTransactionsQuery,
  RevenueTransactionsResponse,
  RevenueTotals,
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

function money(value: unknown): value is string {
  return typeof value === "string" && /^-?\d+\.\d{2}$/.test(value);
}

function totals(value: unknown): value is RevenueTotals {
  return (
    record(value) &&
    money(value.moneyReceived) &&
    money(value.refundsPaid) &&
    money(value.netRevenue) &&
    typeof value.paymentCount === "number" &&
    Number.isInteger(value.paymentCount) &&
    value.paymentCount >= 0 &&
    typeof value.refundCount === "number" &&
    Number.isInteger(value.refundCount) &&
    value.refundCount >= 0
  );
}

function rangeFilters(value: unknown): boolean {
  return (
    record(value) &&
    typeof value.from === "string" &&
    typeof value.to === "string" &&
    sourceFilter(value.source) &&
    (value.method === null || paymentMethod(value.method))
  );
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
    nullableString(value.externalReference) &&
    typeof value.hasEvidence === "boolean" &&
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

function parseSummary(value: unknown): RevenueSummaryResponse {
  if (
    !record(value) ||
    value.currency !== "PHP" ||
    value.timezone !== "Asia/Manila" ||
    !validDate(value.generatedAt) ||
    !rangeFilters(value.filters) ||
    !totals(value.totals) ||
    !Array.isArray(value.bySource) ||
    !value.bySource.every(
      (item) => record(item) && source(item.source) && totals(item),
    ) ||
    !Array.isArray(value.byMethod) ||
    !value.byMethod.every(
      (item) => record(item) && paymentMethod(item.method) && totals(item),
    ) ||
    !record(value.cumulative) ||
    !validDate(value.cumulative.asOf) ||
    value.cumulative.scope !== "ALL_SOURCES_ALL_METHODS" ||
    !money(value.cumulative.netCollectedToDate) ||
    !money(value.cumulative.outstandingAgreedRefunds)
  )
    invalid();

  return value as unknown as RevenueSummaryResponse;
}

function parseTrends(value: unknown): RevenueTrendsResponse {
  if (
    !record(value) ||
    value.currency !== "PHP" ||
    value.timezone !== "Asia/Manila" ||
    !validDate(value.generatedAt) ||
    !rangeFilters(value.filters) ||
    !(value.groupBy === "DAY" || value.groupBy === "MONTH") ||
    !Array.isArray(value.data) ||
    !value.data.every(
      (item) => record(item) && typeof item.bucket === "string" && totals(item),
    )
  )
    invalid();

  return value as unknown as RevenueTrendsResponse;
}

function parseSales(value: unknown): RevenueSalesResponse {
  if (
    !record(value) ||
    value.currency !== "PHP" ||
    value.timezone !== "Asia/Manila" ||
    !validDate(value.generatedAt) ||
    !record(value.filters) ||
    typeof value.filters.from !== "string" ||
    typeof value.filters.to !== "string" ||
    !money(value.bookingGrossSales) ||
    !money(value.bookingDiscounts) ||
    !money(value.bookingSales) ||
    !money(value.rentalSales) ||
    !money(value.completedSales) ||
    typeof value.completedStayCount !== "number" ||
    !Number.isInteger(value.completedStayCount) ||
    value.completedStayCount < 0 ||
    !money(value.retainedCancellationFees) ||
    typeof value.cancellationCount !== "number" ||
    !Number.isInteger(value.cancellationCount) ||
    value.cancellationCount < 0 ||
    typeof value.legacyCompletedStaysWithoutSnapshot !== "number" ||
    !Number.isInteger(value.legacyCompletedStaysWithoutSnapshot) ||
    value.legacyCompletedStaysWithoutSnapshot < 0
  )
    invalid();

  return value as unknown as RevenueSalesResponse;
}

function rangeParams(query: RevenueRangeQuery | RevenueSalesQuery) {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if ("source" in query && query.source && query.source !== "ALL")
    params.set("source", query.source);
  if ("method" in query && query.method) params.set("method", query.method);
  return params;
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

export async function getRevenueSummary(
  query: RevenueRangeQuery = {},
): Promise<RevenueSummaryResponse> {
  const params = rangeParams(query);
  return parseSummary(
    await apiRequest<unknown>(
      `/revenue/summary${params.size ? `?${params}` : ""}`,
    ),
  );
}

export async function getRevenueTrends(
  query: RevenueTrendsQuery = {},
): Promise<RevenueTrendsResponse> {
  const params = rangeParams(query);
  if (query.groupBy) params.set("groupBy", query.groupBy);
  return parseTrends(
    await apiRequest<unknown>(
      `/revenue/trends${params.size ? `?${params}` : ""}`,
    ),
  );
}

export async function getRevenueSales(
  query: RevenueSalesQuery = {},
): Promise<RevenueSalesResponse> {
  const params = rangeParams(query);
  return parseSales(
    await apiRequest<unknown>(
      `/revenue/sales${params.size ? `?${params}` : ""}`,
    ),
  );
}
