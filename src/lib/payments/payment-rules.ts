import type { PaymentMethod } from "./types";

export const paymentMethods: readonly PaymentMethod[] = [
  "CASH",
  "BANK_TRANSFER",
  "E_WALLET",
  "CARD",
  "OTHER",
];

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "Card",
  OTHER: "Other",
};

export function usesPaymentAccount(method: PaymentMethod): boolean {
  return method === "BANK_TRANSFER" || method === "E_WALLET";
}

export function requiresPaymentReference(method: PaymentMethod): boolean {
  return method !== "CASH";
}

export function paymentRuleErrors({
  method,
  paymentAccountId,
  externalReference,
  proofRequired = false,
  hasProof = false,
}: {
  method: PaymentMethod;
  paymentAccountId?: string | null;
  externalReference?: string | null;
  proofRequired?: boolean;
  hasProof?: boolean;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (requiresPaymentReference(method) && !externalReference?.trim())
    errors.externalReference = "Enter the payment reference.";
  if (usesPaymentAccount(method) && !paymentAccountId)
    errors.paymentAccountId = "Choose the matching active payment account.";
  if (!usesPaymentAccount(method) && paymentAccountId)
    errors.paymentAccountId = "This payment method does not use a payment account.";
  if (proofRequired && method !== "CASH" && !hasProof)
    errors.file = "Add payment proof for this non-cash payment.";
  return errors;
}

export function paymentFields({
  method,
  paymentAccountId,
  externalReference,
}: {
  method: PaymentMethod;
  paymentAccountId?: string | null;
  externalReference?: string | null;
}) {
  return {
    method,
    ...(usesPaymentAccount(method) && paymentAccountId
      ? { paymentAccountId }
      : {}),
    ...(requiresPaymentReference(method) && externalReference?.trim()
      ? { externalReference: externalReference.trim() }
      : {}),
  };
}

export function sanitizeMoneyInput(value: string): string {
  const [whole = "", decimals] = value.replace(/[^\d.]/g, "").split(".");
  return decimals === undefined
    ? whole
    : `${whole}.${decimals.slice(0, 2)}`;
}

export function formatMoneyInput(value: string): string {
  const sanitized = sanitizeMoneyInput(value);
  if (!sanitized) return "";
  const [whole = "", decimals = ""] = sanitized.split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "") || "0";
  return `${normalizedWhole}.${decimals.padEnd(2, "0")}`;
}
