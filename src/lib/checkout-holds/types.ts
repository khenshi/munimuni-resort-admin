import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
import type {
  BookingExtraSelection,
  BookingExtraSnapshot,
} from "@/lib/booking-extras";
import type { PackagePricingMode, PackageType } from "@/lib/catalog/types";
import type { PricingBreakdown } from "@/lib/pricing/types";

export type CheckoutHoldStatus = "ACTIVE" | "EXPIRED" | "CONVERTED";
export type CheckoutPaymentOption = "FULL" | "DOWNPAYMENT";

export interface StartCheckoutHoldInput {
  voucherCode?: string | null;
  packageId: string;
  startDate: string;
  endDate?: string;
  guestCount: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  specialRequests?: string;
  selectedExtras?: BookingExtraSelection[];
  paymentOption?: CheckoutPaymentOption;
  idempotencyKey: string;
}

export interface CheckoutHoldBooking {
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
  schedule: {
    checkInTime: string;
    checkOutTime: string;
    timezone: "Asia/Manila";
    scheduledCheckInAt: string;
    scheduledCheckOutAt: string;
  };
}

export interface CheckoutHold {
  reference: string;
  status: CheckoutHoldStatus;
  expiresAt: string;
  totalAmount: string;
  paymentOption: CheckoutPaymentOption;
  downpaymentPercentage: number;
  requiredInitialAmount: string;
  inventoryHeld: boolean;
  booking: CheckoutHoldBooking;
}
