import type { MediaImage } from "@/lib/media/types";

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
  basePrice: string | null;
  weekdayPricePerGuest: string | null;
  weekendPricePerGuest: string | null;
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

export interface PublicPackageAvailability {
  date: string;
  remainingCapacity: number;
}
