import { decimal, record, timestamp, uuid } from "@/lib/vouchers/vouchers-api";
export interface VoucherEvidence {
  id: string;
  code: string;
  name: string;
  discountType: "PERCENTAGE" | "AMOUNT";
  value: string;
  applicationBasis: "SUBTOTAL" | "PER_NIGHT";
  chargeScope: "PACKAGE_ONLY" | "PACKAGE_AND_EXTRAS";
  packageType: "DAY_TOUR" | "OVERNIGHT" | null;
  packageIds: string[];
  startsAt: string | null;
  endsAt: string | null;
}
export interface DiscountAllocation {
  type?: "PACKAGE" | "ENTRANCE" | "EXTRA";
  lineId?: string;
  date: string | null;
  eligibleAmount: string;
  discountAmount: string;
}
export interface VoucherPricing {
  voucher?: VoucherEvidence | null;
  discountAmount?: string;
  discountAllocations?: DiscountAllocation[];
}
function date(v: unknown) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
export function hasValidVoucherPricing(v: unknown): v is VoucherPricing {
  if (!record(v)) return false;
  const s = v.voucher;
  return (
    (s === undefined ||
      s === null ||
      (record(s) &&
        uuid(s.id) &&
        typeof s.code === "string" &&
        typeof s.name === "string" &&
        ["PERCENTAGE", "AMOUNT"].includes(String(s.discountType)) &&
        decimal(s.value) &&
        ["SUBTOTAL", "PER_NIGHT"].includes(String(s.applicationBasis)) &&
        ["PACKAGE_ONLY", "PACKAGE_AND_EXTRAS"].includes(
          String(s.chargeScope),
        ) &&
        (s.packageType === null ||
          ["DAY_TOUR", "OVERNIGHT"].includes(String(s.packageType))) &&
        Array.isArray(s.packageIds) &&
        s.packageIds.every(uuid) &&
        (s.startsAt === null || timestamp(s.startsAt)) &&
        (s.endsAt === null || timestamp(s.endsAt)))) &&
    (v.discountAmount === undefined || decimal(v.discountAmount)) &&
    (v.discountAllocations === undefined ||
      (Array.isArray(v.discountAllocations) &&
        v.discountAllocations.every(
          (r) =>
            record(r) &&
            (r.type === undefined ||
              ["PACKAGE", "ENTRANCE", "EXTRA"].includes(String(r.type))) &&
            (r.lineId === undefined || uuid(r.lineId)) &&
            (r.date === null || date(r.date)) &&
            decimal(r.eligibleAmount) &&
            decimal(r.discountAmount),
        )))
  );
}
