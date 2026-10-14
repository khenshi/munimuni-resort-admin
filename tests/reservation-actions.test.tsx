// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReservationActions } from "@/app/(dashboard)/bookings/components/reservation-actions";
import type { StaffReservation } from "@/lib/reservations/types";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  preview: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));

vi.mock("@/lib/reservations/reservations-api", () => ({
  extendPaymentDeadline: vi.fn(),
  getReservation: vi.fn(),
  replaceReservationAssignments: vi.fn(),
  updateReservationNotes: vi.fn(),
  updateReservationStatus: vi.fn(),
}));

vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  cancelReservation: mocks.cancel,
  previewBookingChange: mocks.preview,
}));

const reservation = {
  id: "booking-1",
  bookingReference: "MUNI-ACTIONS-TEST",
  status: "PENDING",
  package: { accommodationRequirements: [] },
  deposit: { satisfied: true },
  internalNotes: null,
  unitAssignments: [],
} as unknown as StaffReservation;

beforeEach(() => {
  mocks.permissions = ["reservations:update"];
  mocks.preview.mockReset();
  mocks.cancel.mockReset();
});

afterEach(cleanup);

describe("ReservationActions", () => {
  it("does not expose legacy cancellation in the generic status form", () => {
    render(
      <ReservationActions reservation={reservation} onUpdated={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Change status" }));

    expect(screen.getByRole("option", { name: "Confirmed" })).toBeVisible();
    expect(screen.getByRole("option", { name: "Rejected" })).toBeVisible();
    expect(
      screen.queryByRole("option", { name: "Cancelled" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel booking" }),
    ).not.toBeInTheDocument();
  });

  it("exposes dedicated cancellation only with cancellation permission", async () => {
    mocks.permissions = ["reservations:update", "reservations:cancel"];
    mocks.preview.mockResolvedValue({
      previewToken: "a".repeat(64),
      expiresAt: "2026-10-14T02:05:00.000Z",
      bookingVersion: 4,
      kind: "CANCELLATION",
      proposal: null,
      feeQuote: {
        version: 1,
        configuredFee: "200.00",
        appliedFee: "200.00",
        refundableBeforeFee: "1000.00",
        revisedCharges: "0.00",
        revisedPayable: "0.00",
        netRefund: "800.00",
        balanceDue: "0.00",
        availablePayments: "1000.00",
      },
      maximumRefund: "800.00",
      balanceDue: "0.00",
    });
    render(
      <ReservationActions reservation={reservation} onUpdated={vi.fn()} />,
    );

    expect(
      screen.getByRole("button", { name: "Cancel booking" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Cancel booking" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Approved cancellation" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "Your cancellation was approved." } },
    );
    expect(
      screen.getByRole("button", { name: "Preview cancellation" }),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Preview cancellation" }),
    );
    expect(await screen.findByText("Server cancellation quote")).toBeVisible();
    expect(mocks.preview).toHaveBeenCalledWith("booking-1", {
      kind: "CANCELLATION",
    });
  });
});
