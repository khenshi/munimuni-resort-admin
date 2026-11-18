import { apiRequest, ApiRequestError } from "@/lib/api";
import type {
  Voucher,
  VoucherList,
  CreateVoucherInput,
  UpdateVoucherInput,
} from "./types";
export function record(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
export function uuid(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i.test(
      v,
    )
  );
}
export function timestamp(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v) &&
    Number.isFinite(Date.parse(v))
  );
}
export function decimal(v: unknown): v is string {
  return typeof v === "string" && /^\d{1,10}(?:\.\d{1,2})?$/.test(v);
}
function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected voucher response.",
  });
}
export function isVoucherDefinition(v: unknown): boolean {
  return (
    record(v) &&
    typeof v.code === "string" &&
    typeof v.name === "string" &&
    ["ACTIVE", "INACTIVE"].includes(String(v.status)) &&
    ["PERCENTAGE", "AMOUNT"].includes(String(v.discountType)) &&
    decimal(v.value) &&
    (v.maxRedemptions === null ||
      (typeof v.maxRedemptions === "number" &&
        Number.isInteger(v.maxRedemptions) &&
        v.maxRedemptions > 0 &&
        v.maxRedemptions <= 2147483647)) &&
    ["SUBTOTAL", "PER_NIGHT"].includes(String(v.applicationBasis)) &&
    ["PACKAGE_ONLY", "PACKAGE_AND_EXTRAS"].includes(String(v.chargeScope)) &&
    (v.packageType === null ||
      ["DAY_TOUR", "OVERNIGHT"].includes(String(v.packageType))) &&
    Array.isArray(v.packageIds) &&
    v.packageIds.every(uuid) &&
    (v.startsAt === null || timestamp(v.startsAt)) &&
    (v.endsAt === null || timestamp(v.endsAt))
  );
}
export function parseVoucher(v: unknown): Voucher {
  if (
    !record(v) ||
    !isVoucherDefinition(v) ||
    !uuid(v.id) ||
    !["AVAILABLE", "HELD", "CONSUMED"].includes(String(v.redemptionStatus)) ||
    !(v.redeemedAt === null || timestamp(v.redeemedAt)) ||
    typeof v.redemptionsUsed !== "number" ||
    !Number.isInteger(v.redemptionsUsed) ||
    v.redemptionsUsed < 0 ||
    !timestamp(v.createdAt) ||
    !timestamp(v.updatedAt)
  )
    invalid();
  return v as unknown as Voucher;
}
export async function listVouchers(
  query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  } = {},
): Promise<VoucherList> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== "") params.set(k, String(v));
  });
  const v = await apiRequest<unknown>(`/vouchers?${params}`);
  if (
    !record(v) ||
    !Array.isArray(v.data) ||
    !record(v.pagination) ||
    !["page", "limit", "total", "totalPages"].every(
      (k) =>
        typeof v.pagination === "object" &&
        v.pagination !== null &&
        Number.isInteger((v.pagination as Record<string, unknown>)[k]) &&
        Number((v.pagination as Record<string, unknown>)[k]) >= 0,
    )
  )
    invalid();
  return {
    data: v.data.map(parseVoucher),
    pagination: v.pagination as unknown as VoucherList["pagination"],
  };
}
export async function getVoucher(id: string) {
  return parseVoucher(
    await apiRequest<unknown>(`/vouchers/${encodeURIComponent(id)}`),
  );
}
function optionalReason(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 1000)
    throw new ApiRequestError({
      status: 400,
      message: "Enter a reason of up to 1000 characters.",
    });
  return trimmed;
}
export async function createVoucher(input: CreateVoucherInput) {
  return parseVoucher(
    await apiRequest<unknown>("/vouchers", {
      method: "POST",
      body: JSON.stringify({
        ...input,
        code: input.code.trim().toUpperCase(),
      }),
    }),
  );
}
export async function updateVoucher(id: string, input: UpdateVoucherInput) {
  // Whitelist the DTO so even unchecked callers cannot mutate the immutable code.
  const {
    name,
    status,
    discountType,
    value,
    applicationBasis,
    chargeScope,
    maxRedemptions,
    packageType,
    packageIds,
    startsAt,
    endsAt,
  } = input;
  return parseVoucher(
    await apiRequest<unknown>(`/vouchers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        name,
        status,
        discountType,
        value,
        applicationBasis,
        chargeScope,
        maxRedemptions,
        packageType,
        packageIds,
        startsAt,
        endsAt,
        reason: optionalReason(input.reason),
      }),
    }),
  );
}
