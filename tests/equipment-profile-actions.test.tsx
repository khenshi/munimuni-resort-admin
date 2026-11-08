// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EquipmentTypesView } from "@/app/(dashboard)/equipment/components/equipment-types-view";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  canUpdate: true,
  createEquipmentType: vi.fn(),
  getEquipmentType: vi.fn(),
  updateEquipmentType: vi.fn(),
  uploadGalleryImage: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: mocks.canUpdate
        ? ["equipment:read", "equipment:create", "equipment:update"]
        : ["equipment:read"],
    },
  }),
}));
vi.mock("@/lib/equipment/equipment-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createEquipmentType: mocks.createEquipmentType,
  getEquipmentType: mocks.getEquipmentType,
  updateEquipmentType: mocks.updateEquipmentType,
  listEquipmentTypes: vi.fn().mockResolvedValue({
    data: ["QUANTITY", "INDIVIDUAL"].map((trackingMode) => ({
      id: trackingMode,
      name: `${trackingMode} profile`,
      trackingMode,
      description: null,
      capacity: 1,
      rentalPrice: "350.00",
      pricingMode: "PER_HOUR",
      rentalIntervalMinutes: null,
      stock: { total: 2, available: 2, unavailable: 0 },
      status: trackingMode === "QUANTITY" ? "ACTIVE" : "INACTIVE",
      images: [],
      createdAt: "2026-10-17T00:00:00.000Z",
      updatedAt: "2026-10-17T00:00:00.000Z",
    })),
    pagination: { totalPages: 1 },
  }),
}));
vi.mock("@/lib/media/media-api", () => ({
  uploadGalleryImage: mocks.uploadGalleryImage,
}));

afterEach(() => {
  cleanup();
  mocks.canUpdate = true;
  mocks.createEquipmentType.mockReset();
  mocks.getEquipmentType.mockReset();
  mocks.updateEquipmentType.mockReset();
  mocks.uploadGalleryImage.mockReset();
});

describe("rental type action slots", () => {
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

  it("shows rental fields directly without category or rentable controls", async () => {
    render(<EquipmentTypesView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add rental type" }),
    );
    const dialog = screen.getByRole("dialog");

    expect(dialog.querySelector('input[name="rentalPrice"]')).toBeRequired();
    expect(dialog.querySelector('select[name="pricingMode"]')).toBeRequired();
    const rentalPrice = dialog.querySelector(
      'input[name="rentalPrice"]',
    ) as HTMLInputElement;
    fireEvent.change(rentalPrice, { target: { value: "12abc.345" } });
    expect(rentalPrice).toHaveValue("12.34");
    expect(dialog.querySelector('input[type="file"]')).toBeInTheDocument();
    expect(
      dialog.querySelector('input[name="initialStockTotal"]'),
    ).toBeInTheDocument();
    expect(
      dialog.querySelector('input[name="assetGenerationCount"]'),
    ).not.toBeInTheDocument();
    fireEvent.click(
      dialog.querySelector('input[value="INDIVIDUAL"]')!,
    );
    expect(
      dialog.querySelector('input[name="assetGenerationCount"]'),
    ).toBeInTheDocument();
    expect(
      dialog.querySelector('input[name="initialStockTotal"]'),
    ).not.toBeInTheDocument();
    expect(dialog.querySelector('[name="categoryId"]')).not.toBeInTheDocument();
    expect(dialog.querySelector('[name="isRentable"]')).not.toBeInTheDocument();
  });

  it("shows a no-changes message without submitting an unchanged edit", async () => {
    mocks.getEquipmentType.mockResolvedValue({
      id: "QUANTITY",
      name: "QUANTITY profile",
      trackingMode: "QUANTITY",
      description: null,
      capacity: 1,
      rentalPrice: "350.00",
      pricingMode: "PER_HOUR",
      rentalIntervalMinutes: null,
      stock: { total: 2, available: 2, unavailable: 0 },
      status: "ACTIVE",
      images: [],
      createdAt: "2026-10-17T00:00:00.000Z",
      updatedAt: "2026-10-17T00:00:00.000Z",
    });
    render(<EquipmentTypesView />);
    const row = (await screen.findByText("QUANTITY profile")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Edit" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Save rental type" }),
    );

    expect(mocks.updateEquipmentType).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("No changes were made.");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("shows the rental conflict when deactivation is blocked by an ongoing rental", async () => {
    mocks.updateEquipmentType.mockRejectedValue(
      new ApiRequestError({
        status: 409,
        message: "Return outstanding equipment before deactivating rental availability",
      }),
    );

    render(<EquipmentTypesView />);
    const row = (await screen.findByText("QUANTITY profile")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /More actions/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Deactivate" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Deactivate",
      }),
    );

    expect(
      await screen.findByText(
        "Return outstanding equipment before deactivating rental availability",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("A rental type with this name already exists."),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("uploads selected images after creating a rental type", async () => {
    mocks.createEquipmentType.mockResolvedValue({
      id: "new-type",
      name: "Kayak",
      trackingMode: "QUANTITY",
      description: null,
      capacity: null,
      rentalPrice: "350.00",
      pricingMode: "PER_USE",
      rentalIntervalMinutes: null,
      stock: { total: 0, available: 0, unavailable: 0 },
      status: "INACTIVE",
      images: [],
      createdAt: "2026-10-17T00:00:00.000Z",
      updatedAt: "2026-10-17T00:00:00.000Z",
    });
    mocks.uploadGalleryImage.mockResolvedValue({});

    render(<EquipmentTypesView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add rental type" }),
    );
    const dialog = screen.getByRole("dialog");
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Kayak" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Rental price" }), {
      target: { value: "350.00" },
    });
    const file = new File(["image"], "kayak.png", { type: "image/png" });
    fireEvent.change(dialog.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save rental type" }));

    await waitFor(() =>
      expect(mocks.uploadGalleryImage).toHaveBeenCalledWith(
        "equipment-types",
        "new-type",
        expect.objectContaining({ file }),
      ),
    );
  });

  it("sends initial stock only for quantity-tracked types", async () => {
    mocks.createEquipmentType.mockResolvedValue({
      id: "quantity-type",
      name: "Pool lounger",
      trackingMode: "QUANTITY",
      description: null,
      capacity: null,
      rentalPrice: "250.00",
      pricingMode: "PER_DAY",
      rentalIntervalMinutes: null,
      stock: { total: 8, available: 7, unavailable: 1 },
      status: "INACTIVE",
      images: [],
      createdAt: "2026-10-17T00:00:00.000Z",
      updatedAt: "2026-10-17T00:00:00.000Z",
    });

    render(<EquipmentTypesView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add rental type" }),
    );
    const dialog = screen.getByRole("dialog");
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Pool lounger" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Rental price" }), {
      target: { value: "250.00" },
    });
    fireEvent.change(dialog.querySelector('input[name="initialStockTotal"]')!, {
      target: { value: "8" },
    });
    fireEvent.change(
      dialog.querySelector('input[name="initialStockUnavailable"]')!,
      { target: { value: "1" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save rental type" }));

    await waitFor(() =>
      expect(mocks.createEquipmentType).toHaveBeenCalledWith(
        expect.objectContaining({
          initialStock: { totalQuantity: 8, unavailableQuantity: 1 },
        }),
      ),
    );
    expect(mocks.createEquipmentType.mock.calls[0]?.[0]).not.toHaveProperty(
      "assetGeneration",
    );
  });

  it("sends asset generation only for individually tracked types", async () => {
    mocks.createEquipmentType.mockResolvedValue({
      id: "individual-type",
      name: "Single Kayak",
      trackingMode: "INDIVIDUAL",
      description: null,
      capacity: 1,
      rentalPrice: "350.00",
      pricingMode: "PER_HOUR",
      rentalIntervalMinutes: null,
      stock: { total: 3, available: 3, unavailable: 0 },
      status: "INACTIVE",
      images: [],
      createdAt: "2026-10-17T00:00:00.000Z",
      updatedAt: "2026-10-17T00:00:00.000Z",
    });

    render(<EquipmentTypesView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add rental type" }),
    );
    const dialog = screen.getByRole("dialog");
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
      target: { value: "Single Kayak" },
    });
    fireEvent.click(
      dialog.querySelector('input[value="INDIVIDUAL"]')!,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Rental price" }), {
      target: { value: "350.00" },
    });
    fireEvent.change(
      dialog.querySelector('input[name="assetGenerationCount"]')!,
      { target: { value: "3" } },
    );
    fireEvent.change(
      dialog.querySelector('input[name="assetGenerationCodePrefix"]')!,
      { target: { value: "KAYAK" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Save rental type" }));

    await waitFor(() =>
      expect(mocks.createEquipmentType).toHaveBeenCalledWith(
        expect.objectContaining({
          assetGeneration: { count: 3, codePrefix: "KAYAK" },
        }),
      ),
    );
    expect(mocks.createEquipmentType.mock.calls[0]?.[0]).not.toHaveProperty(
      "initialStock",
    );
  });
});
