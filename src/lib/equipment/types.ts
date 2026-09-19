import type { MediaImage } from "@/lib/media/types";

export interface EquipmentCategory {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  typeCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentCategoryList {
  data: EquipmentCategory[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface EquipmentCategoryListQuery {
  search?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface CreateEquipmentCategoryInput {
  name: string;
  description?: string | null;
}

export interface UpdateEquipmentCategoryInput {
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

export type EquipmentTrackingMode = "INDIVIDUAL" | "QUANTITY";
export type EquipmentPricingMode =
  "PER_USE" | "PER_HOUR" | "PER_DAY" | "PER_INTERVAL";
export type EquipmentTypeStatus = "ACTIVE" | "INACTIVE";

export interface EquipmentType {
  id: string;
  category: Pick<EquipmentCategory, "id" | "name" | "isActive">;
  name: string;
  description: string | null;
  trackingMode: EquipmentTrackingMode;
  capacity: number | null;
  isRentable: boolean;
  rentalIntervalMinutes: number | null;
  rentalPrice: string | null;
  pricingMode: EquipmentPricingMode | null;
  status: EquipmentTypeStatus;
  stock: { total: number; unavailable: number; available: number };
  images: MediaImage[];
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentTypeInput {
  categoryId: string;
  name: string;
  description?: string | null;
  trackingMode: EquipmentTrackingMode;
  capacity?: number | null;
  isRentable: boolean;
  rentalIntervalMinutes?: number | null;
  rentalPrice?: string | null;
  pricingMode?: EquipmentPricingMode | null;
}

export type EquipmentAssetCondition =
  "NEW" | "GOOD" | "FAIR" | "POOR" | "DAMAGED";
export type EquipmentAssetStatus = "AVAILABLE" | "MAINTENANCE" | "RETIRED";

export interface EquipmentAsset {
  id: string;
  equipmentType: Pick<EquipmentType, "id" | "name" | "trackingMode" | "status">;
  images: MediaImage[];
  code: string;
  condition: EquipmentAssetCondition;
  status: EquipmentAssetStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}
