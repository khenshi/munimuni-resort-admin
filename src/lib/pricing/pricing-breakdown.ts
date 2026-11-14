import type { PricingBreakdown } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i.test(
      value,
    )
  );
}

function isMoney(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function isPricingBreakdown(value: unknown): value is PricingBreakdown {
  return (
    Array.isArray(value) &&
    value.every((entry) => {
      if (!isRecord(entry)) return false;
      const ruleKind = entry.ruleKind;
      const unit = entry.unit;
      return (
        isIsoDate(entry.date) &&
        isUuid(entry.sourcePackageId) &&
        typeof entry.sourcePackageName === "string" &&
        (entry.ruleId === null || isUuid(entry.ruleId)) &&
        (ruleKind === "BASE" ||
          ruleKind === "DATE_RANGE" ||
          ruleKind === "WEEKDAY") &&
        typeof entry.rateName === "string" &&
        (unit === "PER_PACKAGE" ||
          unit === "PER_NIGHT" ||
          unit === "PER_GUEST") &&
        (entry.chargeType === undefined ||
          entry.chargeType === "PACKAGE" ||
          entry.chargeType === "ENTRANCE" ||
          entry.chargeType === "ADDITIONAL_GUEST") &&
        isMoney(entry.unitPrice) &&
        typeof entry.quantity === "number" &&
        Number.isInteger(entry.quantity) &&
        entry.quantity > 0 &&
        isMoney(entry.subtotal) &&
        (ruleKind === "BASE") === (entry.ruleId === null) &&
        (unit === "PER_GUEST" || entry.quantity === 1)
      );
    })
  );
}
