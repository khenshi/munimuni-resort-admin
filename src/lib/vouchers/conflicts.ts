import { ApiRequestError } from "@/lib/api";
export function isVoucherConflict(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    error.status === 409 &&
    [
      "VOUCHER_UNAVAILABLE",
      "VOUCHER_ALREADY_HELD",
      "VOUCHER_ALREADY_CONSUMED",
    ].includes(error.body?.code ?? "")
  );
}
export function voucherConflictMessage(
  error: unknown,
  staff = false,
): string | null {
  if (!isVoucherConflict(error)) return null;
  const code = (error as ApiRequestError).body?.code;
  if (staff && code === "VOUCHER_ALREADY_HELD")
    return "This voucher is held by another checkout. Review the code and request a fresh quote before starting payment again.";
  if (staff && code === "VOUCHER_ALREADY_CONSUMED")
    return "This voucher has already been consumed. Use another code and request a fresh quote before starting payment again.";
  return "Voucher code is unavailable. Request a fresh quote or preview before starting a new checkout.";
}
