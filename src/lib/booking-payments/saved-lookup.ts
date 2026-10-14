import type { SavedBookingPaymentLookup } from "./types";

const storageKey = "munimuni.booking-payment-request";

export function saveBookingPaymentLookup(
  lookup: SavedBookingPaymentLookup,
): void {
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ reference: lookup.reference }),
    );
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
      typeof value.reference === "string" &&
      value.reference.trim().length > 0
    )
      return { reference: value.reference };
  } catch {
    // Missing or malformed local context is treated as no saved lookup.
  }
  return null;
}
