export interface VoucherDefinition {
  code: string;
  name: string;
  status: "ACTIVE" | "INACTIVE";
  discountType: "PERCENTAGE" | "AMOUNT";
  value: string;
  maxRedemptions: number | null;
  applicationBasis: "SUBTOTAL" | "PER_NIGHT";
  chargeScope: "PACKAGE_ONLY" | "PACKAGE_AND_EXTRAS";
  packageType: "DAY_TOUR" | "OVERNIGHT" | null;
  packageIds: string[];
  startsAt: string | null;
  endsAt: string | null;
}
export interface Voucher extends VoucherDefinition {
  id: string;
  redemptionStatus: "AVAILABLE" | "HELD" | "CONSUMED";
  redeemedAt: string | null;
  redemptionsUsed: number;
  createdAt: string;
  updatedAt: string;
}
export type CreateVoucherInput = VoucherDefinition;
export type UpdateVoucherInput = Partial<Omit<VoucherDefinition, "code">> & {
  reason?: string;
};
export interface VoucherList {
  data: Voucher[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
