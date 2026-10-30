import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  CreatePackagePriceRuleInput,
  PackagePriceRule,
  PackagePriceRuleKind,
  PackagePriceRuleStatus,
  PackagePriceRuleUnit,
  PackagePriceRuleWeekday,
  UpdatePackagePriceRuleInput,
} from "./price-rules-types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected package price-rule response.",
  });
}

const weekdays = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;

function isKind(value: unknown): value is PackagePriceRuleKind {
  return value === "DATE_RANGE" || value === "WEEKDAY";
}

function isUnit(value: unknown): value is PackagePriceRuleUnit {
  return value === "PER_PACKAGE" || value === "PER_NIGHT" || value === "PER_GUEST";
}

function isStatus(value: unknown): value is PackagePriceRuleStatus {
  return value === "ACTIVE" || value === "INACTIVE";
}

function isWeekday(value: unknown): value is PackagePriceRuleWeekday {
  return weekdays.includes(value as PackagePriceRuleWeekday);
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isIsoDateTime(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function parseRule(value: unknown): PackagePriceRule {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.packageId !== "string" ||
    typeof value.name !== "string" ||
    !isUnit(value.unit) ||
    typeof value.amount !== "string" ||
    !/^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value.amount) ||
    !isKind(value.kind) ||
    !(value.startDate === null || isIsoDate(value.startDate)) ||
    !(value.endDate === null || isIsoDate(value.endDate)) ||
    !(value.dayOfWeek === null || isWeekday(value.dayOfWeek)) ||
    !isStatus(value.status) ||
    !isIsoDateTime(value.createdAt) ||
    !isIsoDateTime(value.updatedAt)
  )
    invalidResponse();
  return value as unknown as PackagePriceRule;
}

function parseList(value: unknown): PackagePriceRule[] {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return value.data.map(parseRule);
}

export async function listPackagePriceRules(
  packageId: string,
): Promise<PackagePriceRule[]> {
  return parseList(
    await apiRequest<unknown>(
      `/packages/${encodeURIComponent(packageId)}/price-rules`,
    ),
  );
}

export async function createPackagePriceRule(
  packageId: string,
  input: CreatePackagePriceRuleInput,
): Promise<PackagePriceRule> {
  return parseRule(
    await apiRequest<unknown>(
      `/packages/${encodeURIComponent(packageId)}/price-rules`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function updatePackagePriceRule(
  packageId: string,
  ruleId: string,
  input: UpdatePackagePriceRuleInput,
): Promise<PackagePriceRule> {
  return parseRule(
    await apiRequest<unknown>(
      `/packages/${encodeURIComponent(packageId)}/price-rules/${encodeURIComponent(ruleId)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
}
