import { voucherConflictMessage } from "@/lib/vouchers/conflicts";
import { ApiRequestError, apiRequest } from "@/lib/api";
import type { BookingExtraSelection } from "@/lib/booking-extras";
import type { PaymentMethod } from "@/lib/payments/types";
import { formatMoneyInput, paymentFields } from "@/lib/payments/payment-rules";
import { parseReservation } from "./reservations-api";

export function bookingQuoteError(error: unknown): string {
  const conflict = voucherConflictMessage(error, true);
  if (conflict) return conflict;
  if (!(error instanceof ApiRequestError))
    return "Availability could not be checked. Refresh and try again.";
  if (
    error.status === 502 &&
    error.detail === "The server returned an unexpected catalog response."
  )
    return "Availability details could not be read. Refresh and try again.";
  if (error.status === 404 || error.status === 410)
    return "This package is no longer available. Choose another package.";
  if (error.status >= 500)
    return "Availability could not be checked. Try again shortly.";
  if (error.status === 409)
    return "This booking could not be priced. Refresh and check the package again.";
  return error.message;
}

const philippinePhonePattern =
  /^(?:09\d{9}|\+639\d{9}|0[2-8]\d{8}|\+63[2-8]\d{8})$/;

export function philippinePhoneError(value: string): string | null {
  const normalized = value.replace(/[\s().-]/g, "");
  return philippinePhonePattern.test(normalized)
    ? null
    : "Enter a valid Philippine phone number, such as 0917 123 4567 or +63 917 123 4567.";
}

export function normalizeBookingPhone(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (
    value.trim().startsWith("+63") ||
    (digits.startsWith("63") && digits.length >= 12)
  ) {
    digits = digits.slice(2);
  }
  digits = digits.replace(/^0+/, "").slice(0, 10);
  return digits ? `+63${digits}` : "";
}

export function mainGuestErrors(
  guest: {
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    specialRequests: string;
  },
  emailRequired: boolean,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [key, label] of [
    ["firstName", "First name"],
    ["lastName", "Last name"],
  ] as const) {
    const value = guest[key].trim();
    if (!value) errors[key] = `${label} is required.`;
    else if (value.length > 100)
      errors[key] = `${label} must be 100 characters or fewer.`;
  }
  if (!/^\+63[1-9]\d{9}$/.test(guest.phone)) {
    errors.phone = "Enter 10 digits after +63, without the leading 0.";
  }
  const email = guest.email.trim();
  if (!email && emailRequired) errors.email = "Email is required.";
  else if (
    email &&
    (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  ) {
    errors.email = "Enter a valid email address.";
  }
  if (guest.specialRequests.length > 2000)
    errors.specialRequests = "Use 2000 characters or fewer.";
  return errors;
}

export interface WalkInBookingInput {
  voucherCode?: string | null;
  packageId: string;
  startDate: string;
  endDate?: string;
  guestCount: number;
  selectedExtras?: BookingExtraSelection[];
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  specialRequests?: string;
  quotedTotalAmount: string;
  amount: string;
  method: PaymentMethod;
  paymentAccountId?: string;
  externalReference?: string;
  idempotencyKey: string;
  file?: File;
}

export async function createWalkInBooking(input: WalkInBookingInput) {
  const form = new FormData();
  form.set("selectedExtras", JSON.stringify(input.selectedExtras ?? []));
  const { paymentAccountId, externalReference, method, ...bookingInput } =
    input;
  const fields = paymentFields({
    method,
    paymentAccountId,
    externalReference,
  });
  for (const [key, value] of Object.entries({
    ...bookingInput,
    ...fields,
  })) {
    if (key === "selectedExtras") continue;
    if (value === undefined || value === "") continue;
    const normalizedValue =
      key === "amount" || key === "quotedTotalAmount"
        ? formatMoneyInput(String(value))
        : value;
    form.set(
      key,
      normalizedValue instanceof File
        ? normalizedValue
        : String(normalizedValue),
    );
  }
  return parseReservation(
    await apiRequest<unknown>("/reservations/walk-ins", {
      method: "POST",
      body: form,
    }),
  );
}

export function manilaBookingToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function paymentProofError(file: File | null): string | null {
  if (!file) return null;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return "Choose a JPEG, PNG, or WebP image.";
  if (file.size === 0) return "Choose a non-empty image.";
  if (file.size > 5 * 1024 * 1024) return "The image must be 5 MB or smaller.";
  return null;
}

// File bytes, rather than names alone, bind a retry to the same evidence.
export async function bookingFileFingerprint(file: File | null) {
  if (!file) return null;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  return {
    name: file.name,
    type: file.type,
    size: file.size,
    sha256: Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  };
}
