import type { PaymentMethod } from "@/lib/payments/types";
import type { ReceivingAccountDetails } from "@/lib/payment-accounts/types";

export type RevenueSource = "BOOKING" | "EQUIPMENT_RENTAL";
export type RevenueSourceFilter = "ALL" | RevenueSource;
export type RevenueDirection = "IN" | "OUT";
export type RevenueDirectionFilter = "ALL" | RevenueDirection;
export type RevenueTransactionStatus = "ACTIVE" | "VOIDED";
export type RevenueTransactionStatusFilter = "ALL" | RevenueTransactionStatus;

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
