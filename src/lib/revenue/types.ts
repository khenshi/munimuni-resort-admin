import type { PaymentMethod } from "@/lib/payments/types";
import type { ReceivingAccountDetails } from "@/lib/payment-accounts/types";

export type RevenueSource = "BOOKING" | "EQUIPMENT_RENTAL";
export type RevenueSourceFilter = "ALL" | RevenueSource;
export type RevenueDirection = "IN" | "OUT";
export type RevenueDirectionFilter = "ALL" | RevenueDirection;
export type RevenueTransactionStatus = "ACTIVE" | "VOIDED";
export type RevenueTransactionStatusFilter = "ALL" | RevenueTransactionStatus;

export interface RevenueTotals {
  moneyReceived: string;
  refundsPaid: string;
  netRevenue: string;
  paymentCount: number;
  refundCount: number;
}

export interface RevenueRangeFilters {
  from: string;
  to: string;
  source: RevenueSourceFilter;
  method: PaymentMethod | null;
}

export interface RevenueSummaryResponse {
  currency: "PHP";
  timezone: "Asia/Manila";
  generatedAt: string;
  filters: RevenueRangeFilters;
  totals: RevenueTotals;
  bySource: Array<RevenueTotals & { source: RevenueSource }>;
  byMethod: Array<RevenueTotals & { method: PaymentMethod }>;
  cumulative: {
    asOf: string;
    scope: "ALL_SOURCES_ALL_METHODS";
    netCollectedToDate: string;
    outstandingAgreedRefunds: string;
  };
}

export interface RevenueTrendsResponse {
  currency: "PHP";
  timezone: "Asia/Manila";
  generatedAt: string;
  filters: RevenueRangeFilters;
  groupBy: "DAY" | "MONTH";
  data: Array<RevenueTotals & { bucket: string }>;
}

export interface RevenueSalesResponse {
  currency: "PHP";
  timezone: "Asia/Manila";
  generatedAt: string;
  filters: { from: string; to: string };
  bookingGrossSales: string;
  bookingDiscounts: string;
  bookingSales: string;
  rentalSales: string;
  completedSales: string;
  completedStayCount: number;
  retainedCancellationFees: string;
  cancellationCount: number;
  legacyCompletedStaysWithoutSnapshot: number;
}

export interface RevenueTransaction extends ReceivingAccountDetails {
  id: string;
  reference: string;
  direction: RevenueDirection;
  amount: string;
  movementAt: string;
  source: RevenueSource;
  method: PaymentMethod;
  status: RevenueTransactionStatus;
  voidedAt: string | null;
  includedInTotals: boolean;
  paymentId: string;
  paymentReference: string;
  externalReference: string | null;
  hasEvidence: boolean;
  reservationId: string | null;
  bookingReference: string | null;
  equipmentRentalId: string | null;
  rentalReference: string | null;
}

export interface RevenueTransactionsResponse {
  currency: "PHP";
  timezone: "Asia/Manila";
  generatedAt: string;
  filters: {
    from: string | null;
    to: string | null;
    source: RevenueSourceFilter;
    method: PaymentMethod | null;
  };
  direction: RevenueDirectionFilter;
  status: RevenueTransactionStatusFilter;
  data: RevenueTransaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RevenueTransactionsQuery {
  from?: string;
  to?: string;
  method?: PaymentMethod;
  source?: RevenueSourceFilter;
  direction?: RevenueDirectionFilter;
  status?: RevenueTransactionStatusFilter;
  page?: number;
  limit?: number;
}

export interface RevenueRangeQuery {
  from?: string;
  to?: string;
  method?: PaymentMethod;
  source?: RevenueSourceFilter;
}

export interface RevenueTrendsQuery extends RevenueRangeQuery {
  groupBy?: "DAY" | "MONTH";
}

export interface RevenueSalesQuery {
  from?: string;
  to?: string;
}
