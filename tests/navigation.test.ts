import { describe, expect, it } from "vitest";
import { pathToPage } from "@/config/navigation";
import { navigation } from "@/config/navigation";
import { permissions } from "@/lib/auth/permissions";

describe("navigation route matching", () => {
  it("prefers the rentals item over the broader equipment item", () => {
    expect(pathToPage("/equipment/rentals")).toBe("rentals");
    expect(pathToPage("/equipment/rentals/rental-1")).toBe("rentals");
  });
  it("keeps HR configuration under the Team sidebar destination", () => {
    const people = navigation.find((group) => group.label === "People")!;
    expect(people.items.map((item) => item.key)).toEqual(["hris"]);
    expect(people.items[0].label).toBe("Team");
    expect(people.items.find((item) => item.key === "hris")!.anyOf).toEqual([
      permissions.hrisRead,
      permissions.staffRead,
      permissions.hrisSchedule,
      permissions.hrisAttendance,
      permissions.hrisLeave,
    ]);
    expect(pathToPage("/hris")).toBe("hris");
    expect(pathToPage("/hris/configuration")).toBe("hris");
    expect(pathToPage("/hris/configuration/departments")).toBe("hris");
  });
  it("gates housekeeping and materials navigation by their backend permissions", () => {
    const items = navigation.flatMap((group) => group.items);
    expect(items.find((item) => item.key === "housekeeping")?.permission).toBe(
      permissions.housekeepingRead,
    );
    expect(items.find((item) => item.key === "inventory")?.permission).toBe(
      permissions.housekeepingInventoryRead,
    );
    expect(pathToPage("/housekeeping/configuration")).toBe("housekeeping");
    expect(pathToPage("/inventory/movements")).toBe("inventory");
    expect(pathToPage("/inventory/materials")).toBe("inventory");
  });
});
