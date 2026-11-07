import { describe, expect, it } from "vitest";
import { calculateAdjustedSeasonalPrice } from "@/app/(dashboard)/packages/components/seasonal-pricing-view";

describe("seasonal pricing quick adjustments", () => {
  it("adds a flat increase to the original regular price", () => {
    expect(calculateAdjustedSeasonalPrice("125.00", "flat", "25.50")).toBe(
      "150.50",
    );
  });

  it("applies a percentage increase to the original regular price", () => {
    expect(calculateAdjustedSeasonalPrice("125.00", "percentage", "10")).toBe(
      "137.50",
    );
    expect(calculateAdjustedSeasonalPrice("99.99", "percentage", "2.5")).toBe(
      "102.49",
    );
  });

  it("supports flat and percentage decreases", () => {
    expect(
      calculateAdjustedSeasonalPrice("125.00", "flat", "25.50", "decrease"),
    ).toBe("99.50");
    expect(
      calculateAdjustedSeasonalPrice(
        "125.00",
        "percentage",
        "10",
        "decrease",
      ),
    ).toBe("112.50");
    expect(
      calculateAdjustedSeasonalPrice("100.00", "flat", "100.01", "decrease"),
    ).toBeNull();
  });

  it("keeps currency precision and rejects invalid or overflowing values", () => {
    expect(calculateAdjustedSeasonalPrice("99.99", "flat", "0.01")).toBe(
      "100.00",
    );
    expect(calculateAdjustedSeasonalPrice("100.00", "flat", "-1")).toBeNull();
    expect(
      calculateAdjustedSeasonalPrice("9999999999.99", "flat", "0.01"),
    ).toBeNull();
  });
});
