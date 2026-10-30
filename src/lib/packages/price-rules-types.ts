export type PackagePriceRuleUnit =
  | "PER_PACKAGE"
  | "PER_NIGHT"
  | "PER_GUEST";
export type PackagePriceRuleKind = "DATE_RANGE" | "WEEKDAY";
export type PackagePriceRuleStatus = "ACTIVE" | "INACTIVE";
export type PackagePriceRuleWeekday =
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY";

export interface PackagePriceRule {
  id: string;
  packageId: string;
  name: string;
  unit: PackagePriceRuleUnit;
  amount: string;
  kind: PackagePriceRuleKind;
  startDate: string | null;
  endDate: string | null;
  dayOfWeek: PackagePriceRuleWeekday | null;
  status: PackagePriceRuleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePackagePriceRuleInput {
  name: string;
  unit: PackagePriceRuleUnit;
  amount: string;
  kind: PackagePriceRuleKind;
  startDate?: string | null;
  endDate?: string | null;
  dayOfWeek?: PackagePriceRuleWeekday | null;
  status?: PackagePriceRuleStatus;
}

export interface UpdatePackagePriceRuleInput
  extends Partial<CreatePackagePriceRuleInput> {
  reason?: string;
}
