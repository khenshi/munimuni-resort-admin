/** Inventory quantities use at most three decimal places. */
export function quantityUnits(value: string): bigint | null {
  if (!/^\d{1,11}(?:\.\d{1,3})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * BigInt(1000) + BigInt(fraction.padEnd(3, "0"));
}

export function quantitiesEqual(total: string, parts: string[]): boolean {
  const expected = quantityUnits(total);
  const values = parts.map(quantityUnits);
  return (
    expected !== null &&
    values.every((value) => value !== null) &&
    values.reduce<bigint>(
      (sum, value) => sum + (value ?? BigInt(0)),
      BigInt(0),
    ) === expected
  );
}

export function quantityExceeds(value: string, available: string): boolean {
  const requested = quantityUnits(value);
  const maximum = quantityUnits(available);
  return requested !== null && maximum !== null && requested > maximum;
}

export function addQuantities(left: string, right: string): string {
  const a = quantityUnits(left),
    b = quantityUnits(right);
  if (a === null || b === null) throw new Error("Invalid inventory quantity");
  const total = a + b;
  const whole = total / BigInt(1000);
  const fraction = (total % BigInt(1000))
    .toString()
    .padStart(3, "0")
    .replace(/0+$/, "");
  return `${whole}${fraction ? `.${fraction}` : ""}`;
}
