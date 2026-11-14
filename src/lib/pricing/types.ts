export type PricingBreakdownRuleKind = "BASE" | "DATE_RANGE" | "WEEKDAY";
export type PricingBreakdownUnit = "PER_PACKAGE" | "PER_NIGHT" | "PER_GUEST";
export type PricingBreakdownChargeType =
  "PACKAGE" | "ENTRANCE" | "ADDITIONAL_GUEST";

export interface PricingBreakdownEntry {
  date: string;
  sourcePackageId: string;
  sourcePackageName: string;
  ruleId: string | null;
  ruleKind: PricingBreakdownRuleKind;
  rateName: string;
  unit: PricingBreakdownUnit;
  chargeType?: PricingBreakdownChargeType;
  unitPrice: string;
  quantity: number;
  subtotal: string;
}

export type PricingBreakdown = PricingBreakdownEntry[];
