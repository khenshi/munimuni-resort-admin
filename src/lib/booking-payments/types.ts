import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
import type { PackagePricingMode, PackageType } from "@/lib/catalog/types";
import type { BookingExtraSnapshot } from "@/lib/booking-extras";
import type { ReceivingAccountDetails } from "@/lib/payment-accounts/types";

export type BookingPaymentRequestStatus =
  "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export type BookingPaymentRejectionCode =
  | "PAYMENT_WINDOW_EXPIRED"
  | "AMOUNT_MISMATCH"
  | "INVENTORY_UNAVAILABLE"
  | "PAYMENT_PROOF_INVALID"
  | "PRICE_CHANGED";

export interface SubmitBookingPaymentRequestInput {
  holdReference: string;
  amount: string;
  externalReference: string;
  idempotencyKey: string;
  file: File;
}

export interface BookingPaymentRequest {
  reference: string;
  status: BookingPaymentRequestStatus;
  rejectionCode: BookingPaymentRejectionCode | null;
  inventoryHeld: boolean;
  quotedTotalAmount: string;
  totalAmount: string;
  paymentOption: "FULL" | "DOWNPAYMENT";
  downpaymentPercentage: number;
  requiredInitialAmount: string;
  amount: string;
  booking: {
    package: {
      id: string;
      name: string;
      type: PackageType;
      pricingMode: PackagePricingMode;
      additionalGuestPrice?: string | null;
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
      chargedEntranceGuestCount: number;
      chargedAdditionalGuestCount?: number;
      packageSubtotal: string;
      entranceSubtotal: string;
      additionalGuestSubtotal?: string;
      extrasSubtotal: string;
      totalAmount: string;
    };
    schedule: {
      checkInTime: string;
      checkOutTime: string;
      timezone: "Asia/Manila";
      scheduledCheckInAt: string;
      scheduledCheckOutAt: string;
    };
  };
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  bookingReference: string | null;
  proof: { url: string; expiresAt: string };
}

export type PublicBookingPaymentRequest = Omit<BookingPaymentRequest, "proof">;

export interface SavedBookingPaymentLookup {
  reference: string;
}

export interface StaffBookingPaymentRequest
  extends BookingPaymentRequest, ReceivingAccountDetails {
  id: string;
  externalReference: string | null;
  reservationId: string | null;
  paymentId: string | null;
  reviewedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  heldUnits: Array<{
    id: string;
    code: string;
    accommodationTypeId: string;
  }>;
}

export interface StaffBookingPaymentRequestList {
  data: StaffBookingPaymentRequest[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
