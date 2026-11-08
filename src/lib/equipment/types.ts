import type { MediaImage } from "@/lib/media/types";

export type EquipmentTrackingMode = "INDIVIDUAL" | "QUANTITY";
export type EquipmentPricingMode =
  "PER_USE" | "PER_HOUR" | "PER_DAY" | "PER_INTERVAL";
export type EquipmentTypeStatus = "ACTIVE" | "INACTIVE";

export interface EquipmentPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EquipmentType {
  id: string;
  name: string;
  description: string | null;
  trackingMode: EquipmentTrackingMode;
  capacity: number | null;
  rentalIntervalMinutes: number | null;
  rentalPrice: string;
  pricingMode: EquipmentPricingMode;
  status: EquipmentTypeStatus;
  stock: { total: number; unavailable: number; available: number };
  images: MediaImage[];
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentTypeInput {
  name: string;
  description?: string | null;
  trackingMode: EquipmentTrackingMode;
  capacity?: number | null;
  rentalPrice: string;
  pricingMode: EquipmentPricingMode;
  rentalIntervalMinutes?: number | null;
  initialStock?: {
    totalQuantity: number;
    unavailableQuantity: number;
  };
  assetGeneration?: {
    count: number;
    codePrefix: string;
  };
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

export interface EquipmentTypeCreateResponse extends EquipmentType {
  generatedAssets: Array<Pick<EquipmentAsset, "id" | "code">>;
}

export interface EquipmentTypeList {
  data: EquipmentType[];
  pagination: EquipmentPagination;
}

export interface EquipmentAssetList {
  data: EquipmentAsset[];
  pagination: EquipmentPagination;
}
