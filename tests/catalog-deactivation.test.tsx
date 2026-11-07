// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PackagesView } from "@/app/(dashboard)/packages/components/packages-view";
import {
  AccommodationTypesView,
  describeGeneratedUnits,
} from "@/app/(dashboard)/accommodations/components/accommodation-types-view";

const mocks = vi.hoisted(() => ({
  listPackages: vi.fn(),
  listTypes: vi.fn(),
  updatePackage: vi.fn(),
  updateType: vi.fn(),
}));
vi.mock("@/lib/packages/packages-api", async (original) => ({
  ...(await original<object>()),
  listPackages: mocks.listPackages,
  updatePackage: mocks.updatePackage,
}));
vi.mock("@/lib/accommodations/accommodations-api", async (original) => ({
  ...(await original<object>()),
  listAccommodationTypes: mocks.listTypes,
  updateAccommodationType: mocks.updateType,
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: [
        "packages:read",
        "packages:update",
        "accommodations:read",
        "accommodations:update",
      ],
    },
  }),
}));

const common = {
  id: "record-1",
  name: "Seaside",
  status: "ACTIVE",
  description: null,
  images: [],
  createdAt: "2026-10-14T00:00:00Z",
  updatedAt: "2026-10-14T00:00:00Z",
};
const room = {
  ...common,
  maxGuests: 4,
  unitCount: 1,
  activeUnitCount: 1,
  amenities: [],
};
const item = {
  ...common,
  slug: "seaside",
  type: "OVERNIGHT",
  pricingMode: "FIXED",
  basePrice: "1000.00",
  includedGuests: 4,
  maxGuests: 4,
  shortDescription: null,
  requirements: [],
  inclusions: [],
};
const list = (record: object) => ({
  data: [record],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listPackages.mockResolvedValue(list(item));
  mocks.listTypes.mockResolvedValue(list(room));
  mocks.updatePackage.mockResolvedValue({ ...item, status: "INACTIVE" });
  mocks.updateType.mockResolvedValue({
    ...room,
    status: "INACTIVE",
    generatedUnits: [],
  });
});
afterEach(cleanup);

describe("catalog deactivation reasons", () => {
  it("limits generated unit names in the success notice", () => {
    const units = Array.from({ length: 8 }, (_, index) => ({
      id: `unit-${index + 1}`,
      code: `SEASIDE-${String(index + 1).padStart(2, "0")}`,
      name: `Seaside ${index + 1}`,
      status: "ACTIVE" as const,
    }));

    expect(describeGeneratedUnits(units)).toBe(
      "Seaside 1 (SEASIDE-01), Seaside 2 (SEASIDE-02), Seaside 3 (SEASIDE-03), Seaside 4 (SEASIDE-04), Seaside 5 (SEASIDE-05), and 3 more",
    );
  });

  it("requires a nonblank package reason and sends its trimmed value", async () => {
    render(<PackagesView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Change status" }),
    );
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByRole("combobox"), {
      target: { value: "INACTIVE" },
    });
    const submit = dialog.getByRole("button", { name: "Change status" });
    expect(submit).toBeDisabled();
    fireEvent.change(
      dialog.getByRole("textbox", { name: "Deactivation reason" }),
      { target: { value: "   " } },
    );
    expect(submit).toBeDisabled();
    fireEvent.change(
      dialog.getByRole("textbox", { name: "Deactivation reason" }),
      { target: { value: "  Repairs  " } },
    );
    fireEvent.click(submit);
    await waitFor(() =>
      expect(mocks.updatePackage).toHaveBeenCalledWith("record-1", {
        status: "INACTIVE",
        reason: "Repairs",
      }),
    );
  });

  it("requires an accommodation reason and preserves it after failure", async () => {
    mocks.updateType.mockRejectedValueOnce(new Error("Try again"));
    render(<AccommodationTypesView />);
    fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));
    const dialog = within(screen.getByRole("dialog"));
    const submit = dialog.getByRole("button", { name: "Deactivate" });
    expect(submit).toBeDisabled();
    const reason = dialog.getByRole("textbox", { name: "Deactivation reason" });
    fireEvent.change(reason, { target: { value: "  Repairs  " } });
    fireEvent.click(submit);
    await dialog.findByRole("alert");
    expect(reason).toHaveValue("  Repairs  ");
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.updateType).toHaveBeenCalledTimes(2));
    expect(mocks.updateType).toHaveBeenLastCalledWith("record-1", {
      status: "INACTIVE",
      reason: "Repairs",
    });
  });
});
