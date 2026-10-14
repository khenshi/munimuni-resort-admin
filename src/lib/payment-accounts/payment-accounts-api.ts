import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  PublicPaymentAccount,
  ReceivingAccountDetails,
  ReceivingAccountSnapshot,
} from "./types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, maximum: number): value is string {
  return (
    typeof value === "string" && value.length >= 1 && value.length <= maximum
  );
}

function uuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i.test(
      value,
    )
  );
}

export function isReceivingAccountSnapshot(
  value: unknown,
): value is ReceivingAccountSnapshot {
  return (
    record(value) &&
    text(value.institution, 100) &&
    (value.method === "BANK_TRANSFER" || value.method === "E_WALLET") &&
    text(value.accountName, 150) &&
    text(value.accountNumber, 100)
  );
}

export function hasValidReceivingAccountDetails(
  value: Record<string, unknown>,
): boolean {
  return (
    (value.receivingAccountId === undefined ||
      value.receivingAccountId === null ||
      uuid(value.receivingAccountId)) &&
    (value.receivingAccountSnapshot === undefined ||
      value.receivingAccountSnapshot === null ||
      isReceivingAccountSnapshot(value.receivingAccountSnapshot))
  );
}

export function normalizeReceivingAccountDetails(value: {
  receivingAccountId?: unknown;
  receivingAccountSnapshot?: unknown;
}): ReceivingAccountDetails {
  return {
    receivingAccountId:
      value.receivingAccountId === undefined
        ? null
        : (value.receivingAccountId as string | null),
    receivingAccountSnapshot:
      value.receivingAccountSnapshot === undefined
        ? null
        : (value.receivingAccountSnapshot as ReceivingAccountSnapshot | null),
  };
}

function account(value: unknown): value is PublicPaymentAccount {
  if (
    !record(value) ||
    !isReceivingAccountSnapshot(value) ||
    !uuid(value.id) ||
    !(value.instructions === null || typeof value.instructions === "string") ||
    !Number.isSafeInteger(value.position)
  )
    return false;
  if (value.qr === null) return true;
  if (
    !record(value.qr) ||
    typeof value.qr.url !== "string" ||
    !Number.isSafeInteger(value.qr.width) ||
    !Number.isSafeInteger(value.qr.height)
  )
    return false;
  try {
    return ["https:", "http:"].includes(new URL(value.qr.url).protocol);
  } catch {
    return false;
  }
}

export async function listActivePaymentAccounts(): Promise<
  PublicPaymentAccount[]
> {
  const value = await apiRequest<unknown>("/public/payment-accounts", {
    authenticated: false,
    retryOnUnauthorized: false,
    cache: "no-store",
  });
  if (
    !record(value) ||
    !Array.isArray(value.data) ||
    !value.data.every(account)
  ) {
    throw new ApiRequestError({
      status: 502,
      message: "The payment accounts could not be read. Please try again.",
    });
  }
  return value.data;
}
