import type { MediaImage } from "@/lib/media/types";

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Amenity {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AmenityList {
  data: Amenity[];
  pagination: Pagination;
}

export interface AmenityListQuery {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateAmenityInput {
  name: string;
  description?: string | null;
}

export interface UpdateAmenityInput {
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

export type AccommodationTypeStatus = "ACTIVE" | "INACTIVE";

export interface AccommodationType {
  id: string;
  name: string;
  description: string | null;
  maxGuests: number;
  status: AccommodationTypeStatus;
  amenities: Amenity[];
  unitCount: number;
  activeUnitCount: number;
  images: MediaImage[];
  createdAt: string;
  updatedAt: string;
}

export interface AccommodationTypeList {
  data: AccommodationType[];
  pagination: Pagination;
}

export interface AccommodationTypeListQuery {
  search?: string;
  status?: AccommodationTypeStatus;
  page?: number;
  limit?: number;
}

export interface AccommodationUnitGenerationInput {
  count: number;
  codePrefix: string;
}

export interface AccommodationUnitProvisioningInput {
  targetCount: number;
  codePrefix: string;
}

export interface GeneratedAccommodationUnit {
  id: string;
  code: string;
  name: string;
  status: AccommodationUnitStatus;
}

export interface AccommodationTypeMutationResponse extends AccommodationType {
  generatedUnits: GeneratedAccommodationUnit[];
}

export interface CreateAccommodationTypeInput {
  name: string;
  description?: string | null;
  maxGuests: number;
  amenityIds?: string[];
  unitGeneration?: AccommodationUnitGenerationInput;
}

export interface UpdateAccommodationTypeInput {
  reason?: string;
  name?: string;
  description?: string | null;
  maxGuests?: number;
  status?: AccommodationTypeStatus;
  amenityIds?: string[];
  unitProvisioning?: AccommodationUnitProvisioningInput;
}

export type AccommodationUnitStatus = "ACTIVE" | "INACTIVE" | "MAINTENANCE";
export type HousekeepingStatus = "CLEAN" | "DIRTY" | "CLEANING";

export interface AccommodationUnitHousekeepingTask {
  id: string;
  source: "CHECKOUT" | "MANUAL";
  status: "PENDING" | "IN_PROGRESS";
  priority: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  reservationId: string | null;
  assignedToStaffId: string | null;
  createdAt: string;
}

export type AccommodationUnitBookingStatus = "CONFIRMED" | "CHECKED_IN";

export interface AccommodationUnitBooking {
  id: string;
  bookingReference: string;
  status: AccommodationUnitBookingStatus;
  packageName: string;
  guestName: string;
  guestCount: number;
  startDate: string;
  endDate: string;
}

export interface AccommodationUnit {
  id: string;
  code: string;
  name: string;
  description: string | null;
  status: AccommodationUnitStatus;
  housekeepingStatus: HousekeepingStatus;
  housekeepingTask: AccommodationUnitHousekeepingTask | null;
  accommodationType: Pick<
    AccommodationType,
    "id" | "name" | "maxGuests" | "status"
  >;
  images: MediaImage[];
  createdAt: string;
  updatedAt: string;
}

export interface AccommodationUnitList {
  data: AccommodationUnit[];
  pagination: Pagination;
}

export interface AccommodationUnitListQuery {
  search?: string;
  accommodationTypeId?: string;
  status?: AccommodationUnitStatus;
  page?: number;
  limit?: number;
}

export interface CreateAccommodationUnitInput {
  accommodationTypeId: string;
  code: string;
  name: string;
  description?: string | null;
  status?: AccommodationUnitStatus;
}

export interface UpdateAccommodationUnitInput {
  reason?: string;
  accommodationTypeId?: string;
  code?: string;
  name?: string;
  description?: string | null;
  status?: AccommodationUnitStatus;
}
