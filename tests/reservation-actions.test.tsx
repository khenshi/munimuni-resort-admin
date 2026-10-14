// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReservationActions } from "@/app/(dashboard)/bookings/components/reservation-actions";
import type { StaffReservation } from "@/lib/reservations/types";

const mocks = vi.hoisted(() => ({ permissions: [] as string[] }));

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
});

afterEach(cleanup);

describe("ReservationActions", () => {
  it("does not expose legacy cancellation in the generic status form", () => {
    render(<ReservationActions reservation={reservation} onUpdated={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Change status" }));

    expect(screen.getByRole("option", { name: "Confirmed" })).toBeVisible();
    expect(screen.getByRole("option", { name: "Rejected" })).toBeVisible();
    expect(
      screen.queryByRole("option", { name: "Cancelled" }),
    ).not.toBeInTheDocument();
  });
});
