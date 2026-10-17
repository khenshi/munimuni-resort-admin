interface SavedCheckoutHold {
  packageId: string;
  reference: string;
}

const storageKey = "munimuni.checkout-hold";

export function saveCheckoutHoldReference(value: SavedCheckoutHold): void {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    return;
  }
}

export function getCheckoutHoldReference(packageId: string): string | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? "");
    if (
      typeof value === "object" &&
      value !== null &&
      "packageId" in value &&
      value.packageId === packageId &&
      "reference" in value &&
      typeof value.reference === "string" &&
      value.reference.trim().length > 0
    )
      return value.reference;
  } catch {
    return null;
  }
  return null;
}

export function clearCheckoutHoldReference(): void {
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    return;
  }
}
