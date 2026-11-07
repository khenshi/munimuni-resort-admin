export type BookingExtraStatus = "ACTIVE" | "INACTIVE";
export type BookingExtraPackageType = "DAY_TOUR" | "OVERNIGHT";
export type BookingExtraPricingMode =
  "FLAT" | "PER_GUEST" | "PER_NIGHT" | "PER_QUANTITY";
export type BookingExtraEffect = "NONE" | "EARLY_CHECK_IN";

export interface BookingExtra {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: BookingExtraStatus;
  applicablePackageTypes: BookingExtraPackageType[];
  pricingMode: BookingExtraPricingMode;
  price: string;
  maxQuantity: number | null;
  effect: BookingExtraEffect;
  earlyCheckInTime: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BookingExtraSnapshot {
  id: string;
  name: string;
  pricingMode: BookingExtraPricingMode;
  unitPrice: string;
  quantity: number;
  subtotal: string;
  effect: BookingExtraEffect;
  earlyCheckInTime: string | null;
}

export interface PublicBookingExtra {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  applicablePackageTypes: BookingExtraPackageType[];
  pricingMode: BookingExtraPricingMode;
  price: string;
  maxQuantity: number | null;
  effect: BookingExtraEffect;
  earlyCheckInTime: string | null;
}

export interface BookingExtraSelection {
  extraId: string;
  quantity?: number;
}

export interface BookingExtraList {
  data: BookingExtra[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface BookingExtraListQuery {
  search?: string;
  status?: BookingExtraStatus;
  packageType?: BookingExtraPackageType;
  page?: number;
  limit?: number;
}

export interface CreateBookingExtraInput {
  name: string;
  description?: string | null;
  status?: BookingExtraStatus;
  applicablePackageTypes: BookingExtraPackageType[];
  pricingMode: BookingExtraPricingMode;
  price: string;
  maxQuantity?: number | null;
  effect?: BookingExtraEffect;
  earlyCheckInTime?: string | null;
}

export type UpdateBookingExtraInput = Partial<CreateBookingExtraInput> & {
  slug?: string;
};
