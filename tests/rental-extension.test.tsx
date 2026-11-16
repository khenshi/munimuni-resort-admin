// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RentalOperationsView } from "@/app/(dashboard)/equipment/components/rental-operations-view";
import { ApiRequestError } from "@/lib/api";
import type { EquipmentRental } from "@/lib/rentals/types";

const mocks = vi.hoisted(() => ({
  extendRental: vi.fn(),
  getRental: vi.fn(),
  getRentalAvailability: vi.fn(),
  getReservation: vi.fn(),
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
    user: {
      permissions: ["rentals:read", "rentals:payments"],
    },
  }),
}));
vi.mock("@/lib/equipment/equipment-api", () => ({
  listEquipmentTypes: mocks.listEquipmentTypes,
}));
vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: mocks.getReservation,
  listReservations: mocks.listReservations,
}));
vi.mock("@/lib/payment-accounts/payment-accounts-api", () => ({
  listActiveStaffPaymentAccounts: mocks.listActiveStaffPaymentAccounts,
}));
vi.mock("@/lib/rentals/rentals-api", () => ({
  extendRental: mocks.extendRental,
  getRental: mocks.getRental,
  getRentalAvailability: mocks.getRentalAvailability,
  listRentals: mocks.listRentals,
}));

const rental: EquipmentRental = {
  id: "rental-1",
  reference: "RENT-EXT-001",
  reservationId: "reservation-1",
  equipmentTypeId: "type-1",
  equipmentTypeName: "Single Kayak",
  trackingMode: "QUANTITY",
  quantity: 1,
  returnedQuantity: 0,
  status: "ISSUED",
  serviceDate: "2026-11-17",
  openingTime: "06:00",
  cutoffTime: "17:00",
  timezone: "Asia/Manila",
  issuedAt: "2026-11-17T00:00:00.000Z",
  dueAt: "2026-11-17T01:00:00.000Z",
  returnedAt: null,
  issuedByUserId: "staff-1",
  returnedByUserId: null,
  equipmentAssetIds: [],
  returnAssessment: null,
  charges: [
    {
      id: "charge-1",
      kind: "INITIAL",
      amount: "350.00",
      reason: null,
      rateSnapshot: {
        pricingMode: "PER_HOUR",
        price: "350.00",
        intervalMinutes: null,
        blocks: 1,
        quantity: 1,
        amount: "350.00",
        startsAt: "2026-11-17T00:00:00.000Z",
        dueAt: "2026-11-17T01:00:00.000Z",
      },
    },
  ],
  payments: [],
  paymentSummary: {
    chargedAmount: "350.00",
    paidAmount: "350.00",
    balanceDue: "0.00",
  },
};

function page(data: EquipmentRental[]) {
  return {
    data,
    pagination: { page: 1, limit: 10, total: data.length, totalPages: 1 },
  };
}

async function openExtension(nextRental = rental) {
  mocks.listRentals.mockResolvedValue(page([nextRental]));
  mocks.getRental.mockResolvedValue(nextRental);
  render(<RentalOperationsView />);
  await screen.findByText(nextRental.reference);
  fireEvent.click(screen.getByRole("button", { name: "Review" }));
  await screen.findByRole("dialog", { name: `Rental ${nextRental.reference}` });
  fireEvent.click(screen.getByRole("button", { name: "Extend rental" }));
  await screen.findByText(/Expected extension cost/);
}

beforeEach(() => {
  mocks.listRentals.mockResolvedValue(page([rental]));
  mocks.getRental.mockResolvedValue(rental);
  mocks.getRentalAvailability.mockResolvedValue({
    availableQuantity: 1,
    equipmentTypeId: "type-1",
    evaluatedAt: "2026-11-17T00:00:00.000Z",
    timezone: "Asia/Manila",
    openingTime: "06:00",
    cutoffTime: "17:00",
    withinOperatingHours: true,
    rentable: true,
    trackingMode: "QUANTITY",
    rate: { pricingMode: "PER_HOUR", price: "350.00", intervalMinutes: null },
  });
  mocks.getReservation.mockResolvedValue({ status: "CHECKED_IN" });
  mocks.listActiveStaffPaymentAccounts.mockResolvedValue([]);
});

afterEach(() => {
  cleanup();
  Object.values(mocks).forEach((mock) => mock.mockReset());
});

describe("rental extension form", () => {
  it("explains that the payment covers only the added rental time", async () => {
    await openExtension();

    expect(
      screen.getByRole("textbox", {
        name: /Payment for additional rental time/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Enter the payment received.*350\.00.*added rental time.*Partial payments are allowed.*does not settle the current rental balance/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Full extension payment"),
    ).not.toBeInTheDocument();
  });

  it("blocks an extension payment above the expected cost", async () => {
    await openExtension();

    fireEvent.change(
      screen.getByRole("textbox", {
        name: /Payment for additional rental time/,
      }),
      { target: { value: "800.00" } },
    );

    expect(
      screen.getByText(/Payment cannot exceed the expected extension cost of .*350\.00/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm extension" }),
    ).toBeDisabled();
    expect(mocks.extendRental).not.toHaveBeenCalled();
  });

  it("allows a partial extension payment to be submitted", async () => {
    mocks.extendRental.mockRejectedValue(new Error("stop after request"));
    await openExtension();
    fireEvent.change(
      screen.getByRole("textbox", { name: /Payment for additional rental time/ }),
      { target: { value: "100.00" } },
    );
    expect(screen.getByRole("button", { name: "Confirm extension" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm extension" }));
    await waitFor(() => expect(mocks.extendRental).toHaveBeenCalledWith(
      "rental-1",
      expect.objectContaining({ payment: { amount: "100.00", method: "CASH" } }),
    ));
  });

  it("explains and blocks extensions while a rental balance is due", async () => {
    await openExtension({
      ...rental,
      paymentSummary: {
        chargedAmount: "350.00",
        paidAmount: "300.00",
        balanceDue: "50.00",
      },
    });

    expect(
      screen.getByText(/outstanding balance of .*50\.00.*Settle it before extending/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm extension" }),
    ).toBeDisabled();
  });

  it("does not append stale-details guidance to an outstanding-balance error", async () => {
    mocks.extendRental.mockRejectedValue(
      new ApiRequestError({
        status: 409,
        message: "Settle outstanding rental charges before extending",
      }),
    );
    await openExtension();

    fireEvent.change(
      screen.getByRole("textbox", {
        name: /Payment for additional rental time/,
      }),
      { target: { value: "350.00" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm extension" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      "This rental has an outstanding balance. Settle it before extending the rental.",
    );
    expect(alert).not.toHaveTextContent("Rental details were refreshed");
  });
});
