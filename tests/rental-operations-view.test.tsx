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
import { RentalOperationsView } from "@/app/(dashboard)/equipment/components/rental-operations-view";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  getRentalAvailability: vi.fn(),
  issueRental: vi.fn(),
  listEquipmentTypes: vi.fn(),
  listRentals: vi.fn(),
  listReservations: vi.fn(),
  listActiveStaffPaymentAccounts: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { permissions: ["rentals:read", "rentals:issue"] },
  }),
}));
vi.mock("@/lib/equipment/equipment-api", () => ({
  listEquipmentTypes: mocks.listEquipmentTypes,
}));
vi.mock("@/lib/reservations/reservations-api", () => ({
  listReservations: mocks.listReservations,
}));
vi.mock("@/lib/payment-accounts/payment-accounts-api", () => ({
  listActiveStaffPaymentAccounts: mocks.listActiveStaffPaymentAccounts,
}));
vi.mock("@/lib/rentals/rentals-api", () => ({
  getRentalAvailability: mocks.getRentalAvailability,
  issueRental: mocks.issueRental,
  listRentals: mocks.listRentals,
}));

beforeEach(() => {
  mocks.listRentals.mockResolvedValue({
    data: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  });
  mocks.listReservations.mockResolvedValue({
    data: [{ id: "reservation-1", bookingReference: "BK-001", contact: { firstName: "Mara", lastName: "Reyes" } }],
  });
  mocks.listEquipmentTypes.mockResolvedValue({
    data: [{ id: "type-1", name: "Kayak" }],
  });
  mocks.listActiveStaffPaymentAccounts.mockResolvedValue([]);
  mocks.getRentalAvailability.mockResolvedValue({
    availableQuantity: 4,
    equipmentTypeId: "type-1",
    evaluatedAt: "2026-11-08T02:00:00.000Z",
    timezone: "Asia/Manila",
    openingTime: "06:00",
    cutoffTime: "17:00",
    withinOperatingHours: true,
    rentable: true,
    trackingMode: "QUANTITY",
    rate: { pricingMode: "PER_HOUR", price: "350.00", intervalMinutes: null },
  });
});

afterEach(() => {
  cleanup();
  Object.values(mocks).forEach((mock) => mock.mockReset());
});

describe("equipment rental issue form", () => {
  it("allows quantity and prepaid blocks to be cleared while editing", async () => {
    render(<RentalOperationsView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Issue equipment" }),
    );
    await screen.findByRole("option", { name: "Kayak" });

    fireEvent.change(screen.getByRole("combobox", { name: "Checked-in reservation" }), {
      target: { value: "reservation-1" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Rentable equipment" }), {
      target: { value: "type-1" },
    });
    await screen.findByText(/available.*350\.00/);

    const quantity = screen.getByRole("spinbutton", { name: "Quantity" });
    const blocks = screen.getByRole("spinbutton", { name: "Rental periods" });
    fireEvent.change(quantity, { target: { value: "" } });
    fireEvent.change(blocks, { target: { value: "" } });

    expect(quantity).toHaveProperty("value", "");
    expect(blocks).toHaveProperty("value", "");
  });

  it("uses one rental period automatically for per-use rates", async () => {
    mocks.issueRental.mockRejectedValue(new Error("stop after request"));
    mocks.getRentalAvailability.mockResolvedValue({
      availableQuantity: 4,
      equipmentTypeId: "type-1",
      evaluatedAt: "2026-11-08T02:00:00.000Z",
      timezone: "Asia/Manila",
      openingTime: "06:00",
      cutoffTime: "17:00",
      withinOperatingHours: true,
      rentable: true,
      trackingMode: "QUANTITY",
      rate: { pricingMode: "PER_USE", price: "350.00", intervalMinutes: null },
    });

    render(<RentalOperationsView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Issue equipment" }),
    );
    await screen.findByRole("option", { name: "Kayak" });

    fireEvent.change(screen.getByRole("combobox", { name: "Checked-in reservation" }), {
      target: { value: "reservation-1" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Rentable equipment" }), {
      target: { value: "type-1" },
    });
    await screen.findByText(/available.*350\.00/);

    expect(
      screen.queryByRole("spinbutton", { name: "Rental periods" }),
    ).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("textbox", { name: "Full received payment" }),
      { target: { value: "350.00" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Issue and record payment" }),
    );

    await waitFor(() => expect(mocks.issueRental).toHaveBeenCalled());
    expect(mocks.issueRental).toHaveBeenCalledWith(
      expect.objectContaining({
        blocks: 1,
        payment: { amount: "350.00", method: "CASH" },
      }),
    );
  });

  it("formats the received payment to two decimal places", async () => {
    render(<RentalOperationsView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Issue equipment" }),
    );
    await screen.findByRole("option", { name: "Kayak" });

    const payment = screen.getByRole("textbox", {
      name: "Full received payment",
    });
    fireEvent.change(payment, { target: { value: "350abc" } });
    expect(payment).toHaveValue("350");

    fireEvent.blur(payment);
    expect(payment).toHaveValue("350.00");
  });

  it("explains when equipment cannot be issued outside rental hours", async () => {
    mocks.issueRental.mockRejectedValue(
      new ApiRequestError({
        status: 409,
        message: "Outside rental operating hours",
      }),
    );

    render(<RentalOperationsView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Issue equipment" }),
    );
    await screen.findByRole("option", { name: "Kayak" });

    fireEvent.change(
      screen.getByRole("combobox", { name: "Checked-in reservation" }),
      { target: { value: "reservation-1" } },
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: "Rentable equipment" }),
      { target: { value: "type-1" } },
    );
    await screen.findByText(/available.*350\.00/);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Full received payment" }),
      { target: { value: "350.00" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Issue and record payment" }),
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "Equipment cannot be issued outside rental operating hours.",
    );
    expect(alert).not.toHaveTextContent("Rental details were refreshed");
  });

  it("blocks a received payment above the rental cost", async () => {
    render(<RentalOperationsView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Issue equipment" }),
    );
    await screen.findByRole("option", { name: "Kayak" });

    fireEvent.change(
      screen.getByRole("combobox", { name: "Checked-in reservation" }),
      { target: { value: "reservation-1" } },
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: "Rentable equipment" }),
      { target: { value: "type-1" } },
    );
    await screen.findByText(/available.*350\.00/);
    fireEvent.change(
      screen.getByRole("textbox", { name: "Full received payment" }),
      { target: { value: "400.00" } },
    );

    expect(
      screen.getByText(
        /Received payment cannot exceed the estimated rental cost of .*350\.00\./,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("400.00"),
    ).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByRole("button", { name: "Issue and record payment" }),
    ).toBeDisabled();
    expect(mocks.issueRental).not.toHaveBeenCalled();
  });

  it("allows a positive received payment below the rental cost to be submitted", async () => {
    mocks.issueRental.mockRejectedValue(new Error("stop after request"));
    render(<RentalOperationsView />);
    fireEvent.click(await screen.findByRole("button", { name: "Issue equipment" }));
    await screen.findByRole("option", { name: "Kayak" });
    fireEvent.change(screen.getByRole("combobox", { name: "Checked-in reservation" }), {
      target: { value: "reservation-1" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Rentable equipment" }), {
      target: { value: "type-1" },
    });
    await screen.findByText(/available.*350\.00/);
    fireEvent.change(screen.getByRole("textbox", { name: "Full received payment" }), {
      target: { value: "100.00" },
    });
    expect(screen.getByRole("button", { name: "Issue and record payment" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Issue and record payment" }));
    await waitFor(() => expect(mocks.issueRental).toHaveBeenCalledWith(
      expect.objectContaining({ payment: { amount: "100.00", method: "CASH" } }),
    ));
  });
});
