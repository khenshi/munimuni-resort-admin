export type PaymentMethod =
  "CASH" | "BANK_TRANSFER" | "E_WALLET" | "CARD" | "OTHER";
export type PaymentSubmissionStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface StaffPaymentSubmission {
  id: string;
  amount: string;
  method: PaymentMethod;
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
    contactEmail: string;
    totalAmount: string;
    requiredDepositAmount: string;
    paymentDeadline: string;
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

export interface PaymentSubmissionListQuery {
  status?: PaymentSubmissionStatus;
  page?: number;
  limit?: number;
}
