import type { SavedBookingPaymentLookup } from "./types";

const storageKey = "munimuni.booking-payment-request";

export function saveBookingPaymentLookup(
  lookup: SavedBookingPaymentLookup,
): void {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(lookup));
  } catch {
    // The receipt remains visible even when browser storage is unavailable.
  }
}

export function getSavedBookingPaymentLookup(): SavedBookingPaymentLookup | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? "");
    if (
      typeof value === "object" &&
      value !== null &&
      "reference" in value &&
      "email" in value &&
      typeof value.reference === "string" &&
      typeof value.email === "string"
    )
      return { reference: value.reference, email: value.email };
  } catch {
    // Missing or malformed local context is treated as no saved lookup.
  }
  return null;
}
