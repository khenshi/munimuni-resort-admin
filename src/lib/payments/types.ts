import type {
  ReceivingAccountDetails,
  ReceivingAccountSnapshot,
} from "@/lib/payment-accounts/types";

export type PaymentMethod =
  "CASH" | "BANK_TRANSFER" | "E_WALLET" | "CARD" | "OTHER";
export type PaymentSubmissionStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "SUPERSEDED";
export type PaymentSubmissionPurpose =
  | "RESERVATION_INITIAL"
  | "RESERVATION_BALANCE"
  | "RESERVATION_ADDITIONAL"
  | "EQUIPMENT_RENTAL";

export interface StaffPaymentSubmission extends ReceivingAccountDetails {
  id: string;
  bookingChangeId: string | null;
  purpose?: PaymentSubmissionPurpose;
  amount: string;
  method: PaymentMethod | null;
  externalReference: string | null;
  status: PaymentSubmissionStatus;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  proof: { url: string; expiresAt: string };
  reservation: {
    id: string;
    bookingReference: string;
    contactName: string;
    contactEmail: string | null;
    totalAmount: string;
    requiredDepositAmount: string;
  };
  reviewedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  paymentId: string | null;
}

export interface PaymentSubmissionList {
  data: StaffPaymentSubmission[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PaymentSubmissionListQuery extends PaymentListFilters {
  status?: PaymentSubmissionStatus | "ALL";
  page?: number;
  limit?: number;
}

export interface PaymentStaffIdentity {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}
export interface PaymentRefund {
  id: string;
  reference: string;
  amount: string;
  method: PaymentMethod;
  payoutAccountId: string | null;
  payoutAccountSnapshot: ReceivingAccountSnapshot | null;
  externalReference: string | null;
  reason: string;
  settlementId: string | null;
  hasEvidence: boolean;
  refundedAt: string;
  recordedBy: PaymentStaffIdentity;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: PaymentStaffIdentity | null;
}
export interface RefundSettlement {
  id: string;
  changeId: string;
  agreedAmount: string;
  retainedFee: string;
  refundedAmount: string;
  remainingAmount: string;
}
export interface LedgerPayment extends ReceivingAccountDetails {
  id: string;
  reference: string;
  amount: string;
  method: PaymentMethod;
  externalReference: string | null;
  note: string | null;
  receivedAt: string;
  recordedBy: PaymentStaffIdentity;
  refunds: PaymentRefund[];
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: PaymentStaffIdentity | null;
}
export interface PaymentLedger {
  reservation: {
    id: string;
    bookingReference: string;
    totalAmount: string;
    additionalChargesTotal?: string;
  };
  paymentSummary: import("@/lib/reservations/types").PaymentSummary;
  refundSettlements: RefundSettlement[];
  financialAdjustmentsTotal: string;
  payments: LedgerPayment[];
}
export interface RecordPaymentInput {
  amount: string;
  method: PaymentMethod;
  paymentAccountId?: string;
  externalReference?: string | null;
  note?: string | null;
  receivedAt: string;
  idempotencyKey: string;
}
export interface RecordRefundInput {
  settlementId?: string;
  amount: string;
  method: PaymentMethod;
  paymentAccountId?: string;
  externalReference?: string | null;
  reason: string;
  refundedAt: string;
  idempotencyKey: string;
  file?: File;
}

export interface PaymentListFilters {
  search?: string;
  method?: PaymentMethod;
  from?: string;
  to?: string;
}
export interface PaymentLedgerEntry {
  id: string;
  paymentId: string;
  reference: string;
  kind: "PAYMENT" | "REFUND";
  purpose:
    | "RESERVATION_INITIAL"
    | "RESERVATION_BALANCE"
    | "RESERVATION_ADDITIONAL"
    | "EQUIPMENT_RENTAL";
  amount: string;
  method: PaymentMethod;
  occurredAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  note: string | null;
  externalReference: string | null;
  recordedBy: string;
  reservationId: string | null;
  bookingReference: string | null;
  contactName: string | null;
}
export interface PaymentLedgerList {
  data: PaymentLedgerEntry[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
export interface PaymentLedgerListQuery extends PaymentListFilters {
  page?: number;
  limit?: number;
  kind?: "PAYMENT" | "REFUND";
  status?: "ACTIVE" | "VOIDED";
}
