import type { PackagePricingMode, PackageType } from "@/lib/catalog/types";
import type {
  BookingExtraSelection,
  BookingExtraSnapshot,
} from "@/lib/booking-extras";
import type { ReceivingAccountDetails } from "@/lib/payment-accounts/types";

export type BookingPaymentRequestStatus =
  "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "REQUIRES_RECONCILIATION";

export type BookingPaymentConflict =
  "PRICE_CHANGED" | "INVENTORY_UNAVAILABLE" | "AMOUNT_MISMATCH";

export interface SubmitBookingPaymentRequestInput {
  paymentOption?: "FULL" | "DOWNPAYMENT";
  packageId: string;
  startDate: string;
  endDate?: string;
  guestCount: number;
  selectedExtras?: BookingExtraSelection[];
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  specialRequests?: string;
  quotedTotalAmount: string;
  amount: string;
  externalReference: string;
  idempotencyKey: string;
  file: File;
}

export interface BookingPaymentRequest {
  reference: string;
  status: BookingPaymentRequestStatus;
  conflict: BookingPaymentConflict | null;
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
    pricing: {
      chargedEntranceGuestCount: number;
      packageSubtotal: string;
      entranceSubtotal: string;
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
