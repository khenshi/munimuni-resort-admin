import { describe, expect, it } from "vitest";
import {
  quantitiesEqual,
  quantityExceeds,
  quantityUnits,
} from "@/lib/housekeeping/quantities";

describe("inventory decimal quantities", () => {
  it("accounts for fractional outcomes without floating point rounding", () => {
    expect(quantitiesEqual("0.3", ["0.1", "0.2"])).toBe(true);
    expect(
      quantitiesEqual("99999999999.999", ["99999999999.998", "0.001"]),
    ).toBe(true);
    expect(quantitiesEqual("5", ["2", "2", "0.999"])).toBe(false);
  });
  it("rejects invalid inputs and compares available quantities exactly", () => {
    for (const value of ["-1", "1.0001", "1e2", "NaN", ""])
      expect(quantityUnits(value)).toBeNull();
    expect(quantityExceeds("1.001", "1")).toBe(true);
    expect(quantityExceeds("1.000", "1")).toBe(false);
  });
});
