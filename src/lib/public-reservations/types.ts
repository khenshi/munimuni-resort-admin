import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
import type { BookingExtraSnapshot } from "@/lib/booking-extras";
import type { PricingBreakdown } from "@/lib/pricing/types";
import type {
  PaymentSummary,
  ReservationPackage,
  ReservationStatus,
} from "@/lib/reservations/types";
import type {
  OccupantRegistration,
  ReservationOccupantInput,
} from "@/lib/guests/types";

export interface PublicReservation {
  bookingVersion?: number;
  changeStatus?: "NONE" | "PENDING_REVIEW" | "AWAITING_CONTACT";
  bookingReference: string;
  bookingType: "ADVANCE_RESERVATION" | "WALK_IN";
  status: ReservationStatus;
  package: ReservationPackage;
  stay: {
    startDate: string;
    endDate: string;
    guestCount: number;
    numberOfNights: number;
  };
  schedule: {
    checkInTime: string;
    checkOutTime: string;
    timezone: "Asia/Manila";
    scheduledCheckInAt: string;
    scheduledCheckOutAt: string;
  };
  lifecycle: {
    checkedInAt: string | null;
    checkedOutAt: string | null;
  };
  contact: {
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string;
  };
  specialRequests: string | null;
  extras: BookingExtraSnapshot[];
  occupantRegistration: OccupantRegistrationSummary;
  pricing: VoucherPricing & {
    breakdown: PricingBreakdown | null;
    chargedEntranceGuestCount: number;
    chargedAdditionalGuestCount?: number;
    packageSubtotal: string;
    entranceSubtotal: string;
    additionalGuestSubtotal?: string;
    extrasSubtotal: string;
    totalAmount: string;
  };
  paymentSummary: PaymentSummary;
  deposit: PublicReservationDeposit;
  createdAt: string;
}

export interface PublicReservationDeposit {
  paymentOption?: "FULL" | "DOWNPAYMENT";
  percentage: number;
  requiredAmount: string;
  satisfied: boolean;
}

export type OccupantRegistrationSummary = Pick<
  OccupantRegistration,
  "expectedCount" | "registeredCount" | "complete"
>;

export type PublicReservationOccupants = OccupantRegistration;
export type ReplacePublicOccupantsInput = {
  bookingReference: string;
  email: string;
  occupants: ReservationOccupantInput[];
};
