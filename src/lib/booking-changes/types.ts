import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
import type { BookingExtraSnapshot } from "@/lib/booking-extras";
import type { PackagePricingMode, PackageType } from "@/lib/catalog/types";
import type { PricingBreakdown } from "@/lib/pricing/types";

export type BookingChangeKind = "AMENDMENT" | "CANCELLATION" | "REVISION_HOLD";
export type BookingChangeStatus =
  | "PENDING"
  | "AWAITING_CONTACT"
  | "AWAITING_PAYMENT"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN"
  | "SUPERSEDED"
  | "EXPIRED";
export type BookingChangeSource = "GUEST" | "STAFF";
export type BookingPaymentOption = "FULL" | "DOWNPAYMENT";
export type BookingRefundTiming = "NOW" | "CHECK_IN_DAY";
export type BookingSubmissionEligibilityReason = "OPEN" | "CUTOFF_PASSED";

export interface BookingChangeFeeQuote {
  version: 1 | 2;
  configuredFee: string;
  appliedFee: string;
  refundableBeforeFee: string;
  revisedCharges: string;
  revisedPayable: string;
  netRefund: string;
  balanceDue: string;
  availablePayments: string;
  paymentOption?: BookingPaymentOption | null;
  depositPercentage?: number | null;
  proposedDownpayment?: string;
  requiredPayment?: string;
  paymentShortfall?: string;
  fullPaymentAmount?: string;
  acceptedPaymentAmounts?: string[];
}

export interface BookingChangeProposal {
  package: {
    id: string;
    name: string;
    type: PackageType;
    pricingMode: PackagePricingMode;
    basePrice: string | null;
    additionalGuestPrice?: string | null;
    entrancePricePerGuest: string | null;
    includedGuests: number | null;
    inclusions: Array<{ text: string; position: number }>;
    accommodationRequirements: Array<{
      accommodationTypeId: string;
      accommodationTypeName: string;
      maxGuestsPerUnit: number;
      quantity: number;
    }>;
  };
  stay: {
    startDate: string;
    endDate: string;
    guestCount: number;
    numberOfNights: number;
  };
  contact: {
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string;
  };
  specialRequests: string | null;
  extras: BookingExtraSnapshot[];
  pricing: VoucherPricing & {
    breakdown?: PricingBreakdown;
    chargedEntranceGuestCount: number;
    chargedAdditionalGuestCount?: number;
    packageSubtotal: string;
    entranceSubtotal: string;
    additionalGuestSubtotal?: string;
    extrasSubtotal: string;
    totalAmount: string;
  };
  schedule?: {
    checkInTime: string;
    checkOutTime: string;
    timezone?: "Asia/Manila";
    scheduledCheckInAt?: string;
    scheduledCheckOutAt?: string;
  };
}

export interface BookingChangeSettlement {
  id: string;
  agreedAmount: string;
  retainedFee: string;
  configuredFee: string | null;
  appliedFee: string | null;
  waivedFee: string | null;
  refundTiming?: BookingRefundTiming | null;
  refundDueAt?: string | null;
  refundedAmount: string;
  remainingAmount: string;
}

export interface StaffBookingChange {
  id: string;
  reservationId: string;
  kind: BookingChangeKind;
  status: BookingChangeStatus;
  source: BookingChangeSource;
  bookingVersion: number;
  paymentOption: BookingPaymentOption | null;
  refundTiming: BookingRefundTiming | null;
  paymentRequiredAmount: string | null;
  paymentFullAmount: string | null;
  paymentDueAt: string | null;
  cutoffDays: number | null;
  cutoffAt: string | null;
  approvedAt: string | null;
  proposal: BookingChangeProposal | null;
  feeQuote: BookingChangeFeeQuote | null;
  guestReason: string | null;
  guestMessage: string | null;
  createdAt: string;
  decidedAt: string | null;
  settlement: BookingChangeSettlement | null;
  internalReason: string | null;
  actorUserId: string | null;
  approvedByUserId: string | null;
  waiverReason: string | null;
}

export interface BookingChangeList {
  data: StaffBookingChange[];
  page: number;
  limit: number;
  total: number;
}

export interface BookingChangeListQuery {
  status?: BookingChangeStatus;
  page?: number;
  limit?: number;
}

export interface ApproveBookingChangeInput {
  internalReason: string;
  guestMessage: string;
  agreedRefundAmount: string;
  waiveFee?: boolean;
  waiverReason?: string;
  idempotencyKey: string;
}

export interface RejectBookingChangeInput {
  internalReason: string;
  guestMessage: string;
}

export interface BookingChangeDetailsInput {
  voucherCode?: string | null;
  packageId: string;
  startDate: string;
  endDate?: string;
  guestCount: number;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  specialRequests?: string | null;
  selectedExtras: Array<{ extraId: string; quantity?: number }>;
}

export interface BookingChangePreviewInput {
  kind: "AMENDMENT" | "CANCELLATION";
  details?: BookingChangeDetailsInput;
  paymentOption?: BookingPaymentOption;
  refundTiming?: BookingRefundTiming;
}

export interface BookingSubmissionEligibility {
  canSubmit: boolean;
  reason: BookingSubmissionEligibilityReason;
  cutoffAt: string | null;
  serverNow: string;
}

export interface BookingChangePreview {
  previewToken: string;
  expiresAt: string;
  bookingVersion: number;
  kind: "AMENDMENT" | "CANCELLATION";
  proposal: BookingChangeProposal | null;
  feeQuote: BookingChangeFeeQuote;
  maximumRefund: string;
  balanceDue: string;
  paymentOption: BookingPaymentOption | null;
  depositPercentage: number | null;
  requiredPayment: string;
  paymentShortfall: string;
  fullPaymentAmount: string;
  acceptedPaymentAmounts: string[];
  refundTimingOptions: BookingRefundTiming[];
  refundTiming: BookingRefundTiming | null;
  submissionEligibility: BookingSubmissionEligibility;
}

export interface DirectBookingChangeInput extends ApproveBookingChangeInput {
  previewToken: string;
  refundTiming?: BookingRefundTiming;
}

export interface BookingHoldInput {
  internalReason: string;
  guestMessage: string;
  idempotencyKey: string;
}

export interface BookingRevision {
  id: string;
  reservationId: string;
  version: number;
  source: "INITIAL" | "GUEST" | "STAFF";
  actorUserId: string | null;
  reason: string;
  changeId: string | null;
  before: unknown;
  after: unknown;
  createdAt: string;
}

export interface BookingRevisionList {
  data: BookingRevision[];
}
