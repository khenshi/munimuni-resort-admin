import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
import type { MediaImage } from "@/lib/media/types";
import type {
  BookingExtraSelection,
  BookingExtraSnapshot,
} from "@/lib/booking-extras";
import type { PricingBreakdown } from "@/lib/pricing/types";

export type PackageType = "DAY_TOUR" | "OVERNIGHT";
export type PackagePricingMode = "PER_PERSON" | "FIXED";

export interface PublicAmenity {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface PublicAccommodationType {
  id: string;
  name: string;
  description: string | null;
  maxGuests: number;
  amenities: PublicAmenity[];
  activeUnitCount: number;
  images: MediaImage[];
}

export interface PublicPackageRequirement {
  accommodationType: {
    id: string;
    name: string;
    maxGuests: number;
    images: MediaImage[];
  };
  quantity: number;
}

export interface PublicPackage {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  type: PackageType;
  pricingMode: PackagePricingMode;
  basePrice: string;
  additionalGuestPrice?: string | null;
  includedGuests: number | null;
  maxGuests: number | null;
  requirements: PublicPackageRequirement[];
  inclusions: string[];
  images: MediaImage[];
}

export interface PublicPackageList {
  data: PublicPackage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type PackageUnavailableReason =
  | "GUEST_LIMIT_EXCEEDED"
  | "DAY_TOUR_CAPACITY_EXCEEDED"
  | "ACCOMMODATION_UNAVAILABLE"
  | "BOOKING_DATE_BLOCKED";

export interface BookingDateBlockRange {
  startDate: string;
  endDate: string;
}

export interface DayTourCapacity {
  limit: number;
  reserved: number;
  remaining: number;
}

export interface AccommodationCapacity {
  accommodationTypeId: string;
  accommodationTypeName: string;
  requiredUnits: number;
  activeUnits: number;
  reservedUnits: number;
  availableUnits: number;
}

export interface PackageAvailability {
  package: { id: string; slug: string; type: PackageType };
  startDate: string;
  endDate: string;
  requestedGuests: number;
  available: boolean;
  unavailableReasons: PackageUnavailableReason[];
  bookingDateBlock: BookingDateBlockRange | null;
  dayTourCapacity: DayTourCapacity | null;
  accommodationCapacity: AccommodationCapacity[];
}

export interface PublicReservationQuoteInput {
  voucherCode?: string | null;
  packageId: string;
  startDate: string;
  endDate?: string;
  guestCount: number;
  selectedExtras?: BookingExtraSelection[];
}

export interface PublicReservationQuote {
  package: {
    id: string;
    name: string;
    type: PackageType;
    pricingMode: PackagePricingMode;
    additionalGuestPrice?: string | null;
    includedGuests?: number | null;
    maxGuests?: number | null;
  };
  stay: {
    startDate: string;
    endDate: string;
    guestCount: number;
    numberOfNights: number;
  };
  availability: Omit<
    PackageAvailability,
    "package" | "startDate" | "endDate" | "requestedGuests"
  >;
  pricing: VoucherPricing & {
    basePricePerNight: string | null;
    breakdown: PricingBreakdown;
    chargedEntranceGuestCount: number;
    chargedAdditionalGuestCount?: number;
    packageSubtotal: string;
    entranceSubtotal: string;
    additionalGuestSubtotal?: string;
    extrasSubtotal: string;
    totalAmount: string;
  };
  extras: BookingExtraSnapshot[];
  schedule: {
    checkInTime: string;
    checkOutTime: string;
    timezone: "Asia/Manila";
    scheduledCheckInAt: string;
    scheduledCheckOutAt: string;
  };
  payment: {
    fullPaymentRequired: boolean;
    downpaymentPercentage?: number;
    fullAmount?: string;
    requiredAmount: string;
  };
}
