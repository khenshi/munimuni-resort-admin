import type { PaymentSummary } from "@/lib/reservations/types";

export type UnifiedBookingSource = "RESERVATION" | "BOOKING_PAYMENT_REQUEST";
export type UnifiedBookingSourceFilter = "ALL" | UnifiedBookingSource;
export type UnifiedBookingStatus =
  | "PENDING"
  | "NEEDS_RECONCILIATION"
  | "REJECTED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "CANCELLED";
export type UnifiedReservationStatus =
  "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED";
export type UnifiedRequestStatus =
  "PENDING_REVIEW" | "REQUIRES_RECONCILIATION" | "REJECTED";
export type UnifiedVerificationState =
  "VERIFIED" | "PENDING_REVIEW" | "NEEDS_RECONCILIATION" | "REJECTED";

export interface UnifiedBookingItem {
  key: string;
  source: UnifiedBookingSource;
  id: string;
  reservationId: string | null;
  bookingPaymentRequestId: string | null;
  reference: string;
  status: UnifiedBookingStatus;
  reservationStatus: UnifiedReservationStatus | null;
  requestStatus: UnifiedRequestStatus | null;
  verificationState: UnifiedVerificationState;
  paymentOption: "FULL" | "DOWNPAYMENT";
  requiredInitialAmount: string;
  submittedAmount: string | null;
  paymentSummary: PaymentSummary | null;
  balanceDue: string | null;
  inventoryHeld: boolean;
  units: Array<{
    id: string;
    code: string;
    name: string;
    accommodationTypeId: string;
  }>;
  package: {
    id: string;
    name: string;
    type: "DAY_TOUR" | "OVERNIGHT";
    pricingMode: "PER_PERSON" | "FIXED";
  };
  stay: { startDate: string; endDate: string; guestCount: number };
  contact: {
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string;
  };
  createdAt: string;
  submittedAt: string | null;
}

export interface UnifiedBookingList {
  data: UnifiedBookingItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface UnifiedBookingListQuery {
  search?: string;
  source?: UnifiedBookingSourceFilter;
  status?: UnifiedBookingStatus;
  type?: "DAY_TOUR" | "OVERNIGHT";
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}
