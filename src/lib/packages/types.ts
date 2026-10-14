import type { AccommodationTypeStatus } from "@/lib/accommodations/types";
import type { MediaImage } from "@/lib/media/types";

export type PackageType = "DAY_TOUR" | "OVERNIGHT";
export type PackagePricingMode = "PER_PERSON" | "FIXED";
export type PackageStatus = "DRAFT" | "ACTIVE" | "INACTIVE";

export interface PackageRequirement {
  accommodationType: {
    id: string;
    name: string;
    maxGuests: number;
    status: AccommodationTypeStatus;
    images: MediaImage[];
  };
  quantity: number;
}

export interface StaffPackage {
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
  status: PackageStatus;
  requirements: PackageRequirement[];
  inclusions: string[];
  images: MediaImage[];
  createdAt: string;
  updatedAt: string;
}

export interface PackageListQuery {
  search?: string;
  type?: PackageType;
  status?: PackageStatus;
  page?: number;
  limit?: number;
}

export interface PackageList {
  data: StaffPackage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PackageRequirementInput {
  accommodationTypeId: string;
  quantity: number;
}

export interface CreatePackageInput {
  name: string;
  slug: string;
  shortDescription?: string | null;
  description?: string | null;
  type: PackageType;
  pricingMode: PackagePricingMode;
  basePrice?: string | null;
  weekdayPricePerGuest?: string | null;
  weekendPricePerGuest?: string | null;
  includedGuests?: number | null;
  maxGuests?: number | null;
  requirements?: PackageRequirementInput[];
  inclusions?: string[];
}

export interface UpdatePackageInput extends Partial<CreatePackageInput> {
  reason?: string;
  status?: PackageStatus;
}
