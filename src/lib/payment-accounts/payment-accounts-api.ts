import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  CreatePaymentAccountInput,
  PublicPaymentAccount,
  ReceivingAccountDetails,
  ReceivingAccountSnapshot,
  StaffPaymentAccount,
  UpdatePaymentAccountInput,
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

export function hasValidPayoutAccountDetails(
  value: Record<string, unknown>,
): boolean {
  return (
    (value.payoutAccountId === undefined ||
      value.payoutAccountId === null ||
      uuid(value.payoutAccountId)) &&
    (value.payoutAccountSnapshot === undefined ||
      value.payoutAccountSnapshot === null ||
      isReceivingAccountSnapshot(value.payoutAccountSnapshot))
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

export function normalizePayoutAccountDetails(value: {
  payoutAccountId?: unknown;
  payoutAccountSnapshot?: unknown;
}) {
  return {
    payoutAccountId:
      value.payoutAccountId === undefined
        ? null
        : (value.payoutAccountId as string | null),
    payoutAccountSnapshot:
      value.payoutAccountSnapshot === undefined
        ? null
        : (value.payoutAccountSnapshot as ReceivingAccountSnapshot | null),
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

function staffAccount(value: unknown): value is StaffPaymentAccount {
  if (!account(value) || !record(value)) return false;
  return (
    typeof value.isActive === "boolean" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

function parseAccountList<T>(
  value: unknown,
  isAccount: (item: unknown) => item is T,
  message: string,
): T[] {
  if (
    !record(value) ||
    !Array.isArray(value.data) ||
    !value.data.every(isAccount)
  ) {
    throw new ApiRequestError({ status: 502, message });
  }
  return value.data;
}

export async function listActivePaymentAccounts(): Promise<
  PublicPaymentAccount[]
> {
  return parseAccountList(
    await apiRequest<unknown>("/public/payment-accounts", {
      authenticated: false,
      retryOnUnauthorized: false,
      cache: "no-store",
    }),
    account,
    "The payment accounts could not be read. Please try again.",
  );
}

export async function listPaymentAccounts(): Promise<StaffPaymentAccount[]> {
  return parseAccountList(
    await apiRequest<unknown>("/settings/payment-accounts"),
    staffAccount,
    "The saved payment accounts could not be read. Please try again.",
  );
}

export async function listActiveStaffPaymentAccounts(): Promise<
  StaffPaymentAccount[]
> {
  return (await listPaymentAccounts()).filter((account) => account.isActive);
}

function parseStaffAccount(value: unknown): StaffPaymentAccount {
  if (!staffAccount(value)) {
    throw new ApiRequestError({
      status: 502,
      message: "The server returned an unexpected payment account response.",
    });
  }
  return value;
}

export async function createPaymentAccount(
  input: CreatePaymentAccountInput,
): Promise<StaffPaymentAccount> {
  return parseStaffAccount(
    await apiRequest<unknown>("/settings/payment-accounts", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updatePaymentAccount(
  id: string,
  input: UpdatePaymentAccountInput,
): Promise<StaffPaymentAccount> {
  return parseStaffAccount(
    await apiRequest<unknown>(
      `/settings/payment-accounts/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    ),
  );
}

export async function uploadPaymentAccountQr(
  id: string,
  file: File,
): Promise<StaffPaymentAccount> {
  const body = new FormData();
  body.append("file", file);
  return parseStaffAccount(
    await apiRequest<unknown>(
      `/settings/payment-accounts/${encodeURIComponent(id)}/qr`,
      { method: "POST", body },
    ),
  );
}

export async function removePaymentAccountQr(id: string): Promise<void> {
  await apiRequest<unknown>(
    `/settings/payment-accounts/${encodeURIComponent(id)}/qr`,
    { method: "DELETE" },
  );
}
