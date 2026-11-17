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
  hold: vi.fn(),
  updateNotes: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));

vi.mock("@/lib/reservations/reservations-api", () => ({
  extendPaymentDeadline: vi.fn(),
  getReservation: vi.fn(),
  replaceReservationAssignments: vi.fn(),
  updateReservationNotes: mocks.updateNotes,
  updateReservationStatus: vi.fn(),
}));

vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  cancelReservation: mocks.cancel,
  placeRevisionHold: mocks.hold,
  previewBookingChange: mocks.preview,
}));

const reservation = {
  id: "booking-1",
  bookingReference: "MUNI-ACTIONS-TEST",
  bookingVersion: 4,
  changeStatus: "NONE",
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
  mocks.hold.mockReset();
  mocks.updateNotes.mockReset();
});

afterEach(cleanup);

describe("ReservationActions", () => {
  it("can hide internal notes when the host tab does not own them", () => {
    render(
      <ReservationActions
        reservation={reservation}
        onUpdated={vi.fn()}
        showInternalNotes={false}
      />,
    );

    expect(
      screen.queryByRole("heading", { name: "Internal notes" }),
    ).not.toBeInTheDocument();
  });

  it("does not leave a success notice after saving internal notes", async () => {
    mocks.updateNotes.mockResolvedValue({
      ...reservation,
      internalNotes: "Keep unit ready.",
    });
    render(
      <ReservationActions reservation={reservation} onUpdated={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add notes" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Internal notes" }), {
      target: { value: "Keep unit ready." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save notes" }));

    await vi.waitFor(() =>
      expect(mocks.updateNotes).toHaveBeenCalledWith(
        "booking-1",
        "Keep unit ready.",
      ),
    );
    expect(
      screen.queryByText("Internal notes updated."),
    ).not.toBeInTheDocument();
  });

  it("opens the internal notes editor in a popup", () => {
    render(
      <ReservationActions reservation={reservation} onUpdated={vi.fn()} />,
    );

    expect(
      screen.queryByRole("dialog", { name: "Internal notes" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add notes" }));

    expect(
      screen.getByRole("dialog", { name: "Internal notes" }),
    ).toBeVisible();
    expect(
      screen.getByRole("textbox", { name: "Internal notes" }),
    ).toBeVisible();
  });

  it("does not expose generic reservation status mutation", () => {
    render(
      <ReservationActions reservation={reservation} onUpdated={vi.fn()} />,
    );

    expect(
      screen.queryByRole("button", { name: "Change status" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Cancel booking" }),
    ).not.toBeInTheDocument();
  });

  it("exposes dedicated cancellation only with cancellation permission", async () => {
    mocks.permissions = ["reservations:update", "reservations:cancel"];
    const confirmedReservation = {
      ...reservation,
      status: "CONFIRMED" as const,
    } as StaffReservation;
    mocks.preview.mockResolvedValue({
      previewToken: "a".repeat(64),
      expiresAt: "2026-10-14T02:05:00.000Z",
      bookingVersion: 4,
      kind: "CANCELLATION",
      proposal: null,
      feeQuote: {
        version: 2,
        configuredFee: "200.00",
        appliedFee: "200.00",
        refundableBeforeFee: "1000.00",
        revisedCharges: "0.00",
        revisedPayable: "0.00",
        netRefund: "800.00",
        balanceDue: "0.00",
        availablePayments: "1000.00",
        paymentOption: "FULL",
        depositPercentage: null,
        proposedDownpayment: "0.00",
        requiredPayment: "0.00",
        paymentShortfall: "0.00",
        fullPaymentAmount: "0.00",
        acceptedPaymentAmounts: ["0.00"],
      },
      maximumRefund: "800.00",
      balanceDue: "0.00",
      paymentOption: "FULL",
      depositPercentage: null,
      requiredPayment: "0.00",
      paymentShortfall: "0.00",
      fullPaymentAmount: "0.00",
      acceptedPaymentAmounts: ["0.00"],
      refundTimingOptions: ["NOW", "CHECK_IN_DAY"],
      refundTiming: null,
      submissionEligibility: {
        canSubmit: true,
        reason: "OPEN",
        cutoffAt: "2026-10-18T02:00:00.000Z",
        serverNow: "2026-10-14T02:00:00.000Z",
      },
    });
    render(
      <ReservationActions
        reservation={confirmedReservation}
        onUpdated={vi.fn()}
      />,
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

  it("places a revision hold with separate reasons and an idempotency key", async () => {
    mocks.permissions = ["reservations:amend"];
    const confirmedReservation = {
      ...reservation,
      status: "CONFIRMED" as const,
    } as StaffReservation;
    const getReservation = await import("@/lib/reservations/reservations-api");
    vi.mocked(getReservation.getReservation).mockResolvedValue(reservation);
    mocks.hold.mockResolvedValue({ id: "change-1" });
    render(
      <ReservationActions
        reservation={confirmedReservation}
        onUpdated={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: "Place revision hold" })[0],
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Need to confirm revised arrival" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "Please contact the resort about your booking." } },
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Place revision hold" })[1],
    );

    await vi.waitFor(() =>
      expect(mocks.hold).toHaveBeenCalledWith("booking-1", {
        internalReason: "Need to confirm revised arrival",
        guestMessage: "Please contact the resort about your booking.",
        idempotencyKey: expect.any(String),
      }),
    );
  });

  it("exposes amendment only with amendment permission", () => {
    mocks.permissions = ["reservations:amend"];
    const confirmedReservation = {
      ...reservation,
      status: "CONFIRMED" as const,
    } as StaffReservation;
    render(
      <ReservationActions
        reservation={confirmedReservation}
        onUpdated={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Amend booking" })).toBeVisible();
  });
});
