import { describe, expect, it } from "vitest";
import { pathToPage } from "@/config/navigation";

describe("navigation route matching", () => {
  it("prefers the rentals item over the broader equipment item", () => {
    expect(pathToPage("/equipment/rentals")).toBe("rentals");
    expect(pathToPage("/equipment/rentals/rental-1")).toBe("rentals");
  });
});
