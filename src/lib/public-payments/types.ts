export type PublicPaymentSubmissionPurpose =
  | "RESERVATION_INITIAL"
  | "RESERVATION_BALANCE"
  | "RESERVATION_ADDITIONAL"
  | "EQUIPMENT_RENTAL";
export type PublicPaymentSubmissionMethod =
  "CASH" | "BANK_TRANSFER" | "E_WALLET" | "CARD" | "OTHER";
export type PublicPaymentSubmissionStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "SUPERSEDED";

export interface PublicPaymentSubmission {
  id: string;
  amount: string;
  purpose?: PublicPaymentSubmissionPurpose;
  method: PublicPaymentSubmissionMethod | null;
  externalReference: string | null;
  status: PublicPaymentSubmissionStatus;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  proof: { url: string; expiresAt: string };
}

export interface SubmitRemainingBalanceProofInput {
  bookingReference: string;
  email: string;
  amount: string;
  externalReference: string;
  idempotencyKey: string;
  file: File;
}

export interface PublicPaymentSubmissionList {
  submissions: PublicPaymentSubmission[];
}
