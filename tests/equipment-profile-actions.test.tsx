// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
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
      expect(details.parentElement).toHaveClass("rounded-full");
      expect(
        within(row).getByRole("button", { name: "Edit" }),
      ).toBeInTheDocument();
      if (mode === "QUANTITY") {
        fireEvent.click(
          within(row).getByRole("button", { name: /More actions/ }),
        );
        expect(
          screen.getByRole("menuitem", { name: "Set stock" }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("menuitem", { name: "Deactivate" }),
        ).toBeInTheDocument();
        fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
      } else {
        expect(
          within(row).queryByRole("button", { name: /More actions/ }),
        ).not.toBeInTheDocument();
        expect(
          within(row).getByRole("button", { name: "Activate" }),
        ).toBeInTheDocument();
        expect(
          within(row).queryByRole("button", { name: "Set stock" }),
        ).not.toBeInTheDocument();
      }
    }
  });

  it("does not reserve mutation slots for read-only staff", async () => {
    mocks.canUpdate = false;
    render(<EquipmentTypesView />);
    await screen.findByText("QUANTITY profile");
    for (const details of screen.getAllByRole("button", { name: "Details" })) {
      expect(details).toHaveClass("rounded-full", "bg-surface");
    }
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
  });
});
