// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SeasonalPricingView } from "@/app/(dashboard)/packages/components/seasonal-pricing-view";

const mocks = vi.hoisted(() => ({
  listPackages: vi.fn(),
  listPackagePriceRules: vi.fn(),
  createPackagePriceRule: vi.fn(),
  updatePackagePriceRule: vi.fn(),
}));

vi.mock("@/lib/packages/packages-api", () => ({
  listPackages: mocks.listPackages,
}));
vi.mock("@/lib/packages/price-rules-api", () => ({
  listPackagePriceRules: mocks.listPackagePriceRules,
  createPackagePriceRule: mocks.createPackagePriceRule,
  updatePackagePriceRule: mocks.updatePackagePriceRule,
}));

const packageOne = {
  id: "package-1",
  name: "Day Tour",
  slug: "day-tour",
  shortDescription: null,
  description: null,
  type: "DAY_TOUR" as const,
  pricingMode: "FIXED" as const,
  basePrice: "100.00",
  includedGuests: 2,
  maxGuests: 6,
  status: "ACTIVE" as const,
  requirements: [],
  inclusions: [],
  images: [],
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
};
const packageTwo = {
  ...packageOne,
  id: "package-2",
  name: "Overnight Stay",
  slug: "overnight-stay",
  type: "OVERNIGHT" as const,
  basePrice: "250.00",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listPackages.mockResolvedValue({
    data: [packageOne, packageTwo],
    pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
  mocks.listPackagePriceRules.mockResolvedValue([]);
});

afterEach(cleanup);

describe("seasonal pricing quick adjustment", () => {
  it("fills every selected package price from its original price without saving", async () => {
    render(<SeasonalPricingView canUpdate />);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Add seasonal pricing" }),
      ).toBeEnabled(),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Add seasonal pricing" }),
    );
    fireEvent.change(screen.getByLabelText("Package 1"), {
      target: { value: "package-1" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Add another package" }),
    );
    fireEvent.change(screen.getByLabelText("Package 2"), {
      target: { value: "package-2" },
    });

    fireEvent.change(screen.getByLabelText(/Increase amount/), {
      target: { value: "25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(screen.getAllByLabelText("New seasonal price")).toHaveLength(2);
    expect(screen.getAllByLabelText("New seasonal price")[0]).toHaveValue(
      "125.00",
    );
    expect(screen.getAllByLabelText("New seasonal price")[1]).toHaveValue(
      "275.00",
    );
    expect(mocks.createPackagePriceRule).not.toHaveBeenCalled();

    fireEvent.change(screen.getAllByLabelText("New seasonal price")[0], {
      target: { value: "130.00" },
    });
    expect(screen.getAllByLabelText("New seasonal price")[0]).toHaveValue(
      "130.00",
    );
  });

  it("switches to percentage adjustment without changing the existing save boundary", async () => {
    render(<SeasonalPricingView canUpdate />);
    await screen.findByRole("button", { name: "Add seasonal pricing" });
    fireEvent.click(
      screen.getByRole("button", { name: "Add seasonal pricing" }),
    );
    fireEvent.change(screen.getByLabelText("Package 1"), {
      target: { value: "package-1" },
    });
    fireEvent.change(screen.getByLabelText("Adjustment type"), {
      target: { value: "percentage" },
    });
    fireEvent.change(screen.getByLabelText(/Increase percentage/), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(screen.getByLabelText("New seasonal price")).toHaveValue("110.00");
    expect(mocks.createPackagePriceRule).not.toHaveBeenCalled();
  });

  it("applies a decrease to the selected package price", async () => {
    render(<SeasonalPricingView canUpdate />);
    await screen.findByRole("button", { name: "Add seasonal pricing" });
    fireEvent.click(
      screen.getByRole("button", { name: "Add seasonal pricing" }),
    );
    fireEvent.change(screen.getByLabelText("Package 1"), {
      target: { value: "package-1" },
    });
    fireEvent.change(screen.getByLabelText("Adjustment direction"), {
      target: { value: "decrease" },
    });
    fireEvent.change(screen.getByLabelText(/Decrease amount/), {
      target: { value: "25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(screen.getByLabelText("New seasonal price")).toHaveValue("75.00");
    expect(mocks.createPackagePriceRule).not.toHaveBeenCalled();
  });

  it("requires confirmation before replacing an overlapping seasonal rule", async () => {
    mocks.listPackagePriceRules.mockImplementation(async (packageId: string) =>
      packageId === "package-1"
        ? [
            {
              id: "rule-1",
              packageId: "package-1",
              name: "Existing peak pricing",
              unit: "PER_PACKAGE" as const,
              amount: "140.00",
              kind: "WEEKDAY" as const,
              startDate: "2026-12-01",
              endDate: "2026-12-11",
              dayOfWeek: "MONDAY" as const,
              status: "ACTIVE" as const,
              createdAt: "2026-10-01T00:00:00.000Z",
              updatedAt: "2026-10-01T00:00:00.000Z",
            },
          ]
        : [],
    );

    render(<SeasonalPricingView canUpdate />);
    await screen.findByRole("button", { name: "Add seasonal pricing" });
    fireEvent.click(
      screen.getByRole("button", { name: "Add seasonal pricing" }),
    );
    fireEvent.change(screen.getByPlaceholderText("Peak season"), {
      target: { value: "Holiday pricing" },
    });
    const dateInputs = screen
      .getAllByDisplayValue("")
      .filter(
        (element): element is HTMLInputElement =>
          element instanceof HTMLInputElement && element.type === "date",
      );
    fireEvent.change(dateInputs[0], {
      target: { value: "2026-12-01" },
    });
    fireEvent.change(dateInputs[1], {
      target: { value: "2026-12-10" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Monday" }));
    fireEvent.change(screen.getByLabelText("Package 1"), {
      target: { value: "package-1" },
    });
    fireEvent.change(screen.getByLabelText("New seasonal price"), {
      target: { value: "150.00" },
    });

    const saveButtons = screen.getAllByRole("button", {
      name: "Add seasonal pricing",
    });
    fireEvent.click(saveButtons[saveButtons.length - 1]);

    expect(
      await screen.findByRole("heading", {
        name: "Confirm seasonal price replacement",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Existing price")).toBeInTheDocument();
    expect(screen.getByText("Proposed price")).toBeInTheDocument();
    expect(screen.getByText(/₱140\.00/)).toBeInTheDocument();
    expect(screen.getAllByText(/₱150\.00/)).toHaveLength(2);
    expect(mocks.updatePackagePriceRule).not.toHaveBeenCalled();
    expect(mocks.createPackagePriceRule).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", { name: "Replace and continue" }),
    );
    await waitFor(() =>
      expect(mocks.updatePackagePriceRule).toHaveBeenCalledWith(
        "package-1",
        "rule-1",
        expect.objectContaining({ status: "INACTIVE" }),
      ),
    );
    expect(mocks.createPackagePriceRule).toHaveBeenCalled();
  });
});

describe("seasonal pricing date-range editing", () => {
  it("allows open-ended recurring weekday rules", async () => {
    mocks.createPackagePriceRule.mockResolvedValue({});

    render(<SeasonalPricingView canUpdate />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add seasonal pricing" }),
    );
    fireEvent.change(screen.getByPlaceholderText("Peak season"), {
      target: { value: "Permanent Friday pricing" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Friday" }));
    fireEvent.change(screen.getByLabelText("Package 1"), {
      target: { value: "package-1" },
    });
    fireEvent.change(screen.getByLabelText("New seasonal price"), {
      target: { value: "150.00" },
    });

    expect(screen.getByLabelText("Start date")).not.toBeRequired();
    expect(screen.getByLabelText("End date")).not.toBeRequired();
    const saveButtons = screen.getAllByRole("button", {
      name: "Add seasonal pricing",
    });
    fireEvent.click(saveButtons[saveButtons.length - 1]);

    await waitFor(() =>
      expect(mocks.createPackagePriceRule).toHaveBeenCalledWith(
        "package-1",
        expect.objectContaining({
          name: "Permanent Friday pricing",
          kind: "WEEKDAY",
          startDate: null,
          endDate: null,
          dayOfWeek: "FRIDAY",
          status: "ACTIVE",
        }),
      ),
    );
  });

  it("lets users choose a date-range rule when creating seasonal pricing", async () => {
    mocks.createPackagePriceRule.mockResolvedValue({});

    render(<SeasonalPricingView canUpdate />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Add seasonal pricing" }),
    );
    fireEvent.change(screen.getByLabelText("Pricing rule type"), {
      target: { value: "DATE_RANGE" },
    });
    fireEvent.change(screen.getByPlaceholderText("Peak season"), {
      target: { value: "Holiday pricing" },
    });
    const dateInputs = screen
      .getAllByDisplayValue("")
      .filter(
        (element): element is HTMLInputElement =>
          element instanceof HTMLInputElement && element.type === "date",
      );
    fireEvent.change(dateInputs[0], {
      target: { value: "2026-12-16" },
    });
    fireEvent.change(dateInputs[1], {
      target: { value: "2026-12-17" },
    });
    fireEvent.change(screen.getByLabelText("Package 1"), {
      target: { value: "package-1" },
    });
    fireEvent.change(screen.getByLabelText("New seasonal price"), {
      target: { value: "150.00" },
    });
    const saveButtons = screen.getAllByRole("button", {
      name: "Add seasonal pricing",
    });
    fireEvent.click(saveButtons[saveButtons.length - 1]);

    await waitFor(() =>
      expect(mocks.createPackagePriceRule).toHaveBeenCalledWith(
        "package-1",
        expect.objectContaining({
          name: "Holiday pricing",
          kind: "DATE_RANGE",
          startDate: "2026-12-16",
          endDate: "2026-12-18",
          dayOfWeek: null,
          status: "ACTIVE",
        }),
      ),
    );
  });

  it("shows the edit action and saves date-range rules", async () => {
    const dateRangeRule = {
      id: "date-range-rule-1",
      packageId: "package-1",
      name: "Holiday rate",
      unit: "PER_PACKAGE" as const,
      amount: "140.00",
      kind: "DATE_RANGE" as const,
      startDate: "2026-12-16",
      endDate: "2026-12-18",
      dayOfWeek: null,
      status: "ACTIVE" as const,
      createdAt: "2026-10-01T00:00:00.000Z",
      updatedAt: "2026-10-01T00:00:00.000Z",
    };
    mocks.listPackagePriceRules.mockImplementation(async (packageId: string) =>
      packageId === "package-1" ? [dateRangeRule] : [],
    );
    mocks.updatePackagePriceRule.mockResolvedValue(dateRangeRule);

    render(<SeasonalPricingView canUpdate />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Edit Holiday rate" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Edit seasonal pricing" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Applies to every day")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Peak season"), {
      target: { value: "Holiday pricing" },
    });
    fireEvent.change(screen.getByLabelText("New seasonal price"), {
      target: { value: "150.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(mocks.updatePackagePriceRule).toHaveBeenCalledWith(
        "package-1",
        "date-range-rule-1",
        expect.objectContaining({
          name: "Holiday pricing",
          amount: "150.00",
          kind: "DATE_RANGE",
          startDate: "2026-12-16",
          endDate: "2026-12-18",
          dayOfWeek: null,
          status: "ACTIVE",
        }),
      ),
    );
  });
});
