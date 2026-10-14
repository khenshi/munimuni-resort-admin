import type {
  BookingChangeFeeQuote,
  BookingChangePreviewInput,
  BookingChangeProposal,
  BookingChangeSettlement,
  BookingChangeStatus,
} from "@/lib/booking-changes/types";

export interface BookingManagementIdentity {
  bookingReference: string;
  email: string;
}

export interface BookingManagementOtpResponse {
  message: string;
}

export interface BookingManagementToken {
  managementToken: string;
  expiresAt: string;
}

export interface BookingFeePolicy {
  currency: "PHP";
  bookingChangeFee: string;
  bookingCancellationFee: string;
  approvalRequired: true;
}

export interface SubmitGuestBookingChangeInput {
  previewToken: string;
  acknowledgeFees: true;
  reason: string;
  idempotencyKey: string;
}

export type BookingManagementProposal = Omit<
  BookingChangeProposal,
  "schedule"
> & {
  schedule?: {
    checkInTime: string;
    checkOutTime: string;
  };
};

export interface BookingManagementPreview {
  previewToken: string;
  expiresAt: string;
  bookingVersion: number;
  kind: "AMENDMENT" | "CANCELLATION";
  proposal: BookingManagementProposal | null;
  feeQuote: BookingChangeFeeQuote;
  maximumRefund: string;
  balanceDue: string;
}

export interface GuestBookingChange {
  id: string;
  reservationId: string;
  kind: "AMENDMENT" | "CANCELLATION" | "REVISION_HOLD";
  status: BookingChangeStatus;
  source: "GUEST" | "STAFF";
  bookingVersion: number;
  proposal: BookingManagementProposal | null;
  feeQuote: BookingChangeFeeQuote | null;
  guestReason: string | null;
  guestMessage: string | null;
  createdAt: string;
  decidedAt: string | null;
  settlement: BookingChangeSettlement | null;
}

export interface GuestBookingChangeList {
  data: GuestBookingChange[];
  page: number;
  limit: number;
  total: number;
}

export type {
  BookingChangeFeeQuote,
  BookingChangePreviewInput,
  BookingChangeSettlement,
  BookingChangeStatus,
};
