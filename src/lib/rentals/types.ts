import type {
  EquipmentAssetCondition,
  EquipmentPricingMode,
  EquipmentTrackingMode,
} from "@/lib/equipment/types";
import type { ReceivingAccountSnapshot } from "@/lib/payment-accounts/types";
import type { PaymentMethod } from "@/lib/payments/types";

export type RentalStatus = "ISSUED" | "RETURNED";
export type RentalPaymentMethod = PaymentMethod;
export interface RentalRate {
  pricingMode: EquipmentPricingMode;
  price: string;
  intervalMinutes: number | null;
}
export interface RentalAvailability {
  equipmentTypeId: string;
  evaluatedAt: string;
  timezone: "Asia/Manila";
  openingTime: string;
  cutoffTime: string;
  withinOperatingHours: boolean;
  rentable: boolean;
  trackingMode: EquipmentTrackingMode;
  availableQuantity: number;
  rate: RentalRate | null;
}
export interface EquipmentRental {
  id: string;
  reference: string;
  reservationId: string;
  equipmentTypeId: string;
  equipmentTypeName: string;
  trackingMode: EquipmentTrackingMode;
  quantity: number;
  returnedQuantity: number;
  status: RentalStatus;
  serviceDate: string;
  openingTime: string;
  cutoffTime: string;
  timezone: "Asia/Manila";
  issuedAt: string;
  dueAt: string;
  returnedAt: string | null;
  issuedByUserId: string;
  returnedByUserId: string | null;
  equipmentAssetIds: string[];
  returnAssessment: {
    assetConditions: Array<{
      equipmentAssetId: string;
      condition: EquipmentAssetCondition;
    }>;
    damagedQuantity: number;
    note: string | null;
  } | null;
  charges: Array<{
    id: string;
    kind: "INITIAL" | "EXTENSION" | "EXTRA";
    amount: string;
    reason: string | null;
    rateSnapshot:
      | ({
          pricingMode: EquipmentPricingMode;
          price: string;
          intervalMinutes: number | null;
          blocks: number;
          quantity: number;
          amount: string;
          startsAt: string;
          dueAt: string;
        } & Record<string, unknown>)
      | null;
  }>;
  payments: Array<{
    id: string;
    reference: string;
    amount: string;
    method: RentalPaymentMethod;
    receivingAccountId: string | null;
    receivingAccountSnapshot: ReceivingAccountSnapshot | null;
    externalReference: string | null;
    receivedAt: string;
    voidedAt: string | null;
    voidedByUserId: string | null;
    voidReason: string | null;
  }>;
  paymentSummary: {
    chargedAmount: string;
    paidAmount: string;
    balanceDue: string;
  };
}
export interface RentalList {
  data: EquipmentRental[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
export interface IssueRentalInput {
  reservationId: string;
  equipmentTypeId: string;
  quantity: number;
  blocks: number;
  equipmentAssetIds?: string[];
  expectedRate: RentalRate;
  payment: {
    amount: string;
    method: RentalPaymentMethod;
    paymentAccountId?: string;
    externalReference?: string | null;
  };
  idempotencyKey: string;
}
