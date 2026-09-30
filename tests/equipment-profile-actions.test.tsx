// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EquipmentTypesView } from "@/app/(dashboard)/equipment/components/equipment-types-view";

const mocks = vi.hoisted(() => ({ canUpdate: true }));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: mocks.canUpdate
        ? ["equipment:read", "equipment:update"]
        : ["equipment:read"],
    },
  }),
}));
vi.mock("@/lib/equipment/equipment-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  listEquipmentCategories: vi.fn().mockResolvedValue({ data: [] }),
  listEquipmentTypes: vi.fn().mockResolvedValue({
    data: ["QUANTITY", "INDIVIDUAL"].map((trackingMode) => ({
      id: trackingMode,
      name: `${trackingMode} profile`,
      trackingMode,
      category: { id: "category", name: "Equipment" },
      stock: { total: 2, available: 2, unavailable: 0 },
      status: trackingMode === "QUANTITY" ? "ACTIVE" : "INACTIVE",
      images: [],
    })),
    pagination: { totalPages: 1 },
  }),
}));

afterEach(() => {
  cleanup();
  mocks.canUpdate = true;
});

describe("equipment profile action slots", () => {
  it("aligns actions without offering stock changes for individual tracking", async () => {
    render(<EquipmentTypesView />);
    for (const mode of ["QUANTITY", "INDIVIDUAL"]) {
      const name = await screen.findByText(`${mode} profile`);
      const row = name.closest("tr")!;
      const details = within(row).getByRole("button", { name: "Details" });
      expect(details.parentElement).toHaveClass(
        "grid-cols-[4rem_3rem_5rem_6rem]",
      );
      expect(within(row).getByRole("button", { name: "Edit" })).toHaveClass(
        "bg-surface",
      );
      const stockSlot = details.parentElement!.children[2];
      expect(stockSlot.childElementCount).toBe(mode === "QUANTITY" ? 1 : 0);
      expect(stockSlot.querySelector("button:disabled")).toBeNull();
    }
    expect(screen.getAllByRole("button", { name: "Set stock" })).toHaveLength(
      1,
    );
  });

  it("does not reserve mutation slots for read-only staff", async () => {
    mocks.canUpdate = false;
    render(<EquipmentTypesView />);
    await screen.findByText("QUANTITY profile");
    for (const details of screen.getAllByRole("button", { name: "Details" })) {
      expect(details.parentElement).toHaveClass("grid-cols-[4rem]");
    }
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
  });
});
