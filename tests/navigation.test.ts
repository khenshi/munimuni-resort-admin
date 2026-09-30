import { describe, expect, it } from "vitest";
import { pathToPage } from "@/config/navigation";
import { navigation } from "@/config/navigation";
import { permissions } from "@/lib/auth/permissions";

describe("navigation route matching", () => {
  it("prefers the rentals item over the broader equipment item", () => {
    expect(pathToPage("/equipment/rentals")).toBe("rentals");
    expect(pathToPage("/equipment/rentals/rental-1")).toBe("rentals");
  });
  it("gates housekeeping and materials navigation by their backend permissions", () => {
    const items = navigation.flatMap((group) => group.items);
    expect(items.find((item) => item.key === "housekeeping")?.permission).toBe(
      permissions.housekeepingRead,
    );
    expect(items.find((item) => item.key === "inventory")?.permission).toBe(
      permissions.housekeepingInventoryRead,
    );
  });
});
