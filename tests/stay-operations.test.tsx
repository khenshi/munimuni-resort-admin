// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StayOperations } from "@/app/(dashboard)/bookings/components/stay-operations";
import type { StaffReservation } from "@/lib/reservations/types";

const mocks = vi.hoisted(() => ({
  readiness: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: ["reservations:check-in"] } }),
}));

vi.mock("@/lib/reservations/reservations-api", () => ({
  checkInReservation: vi.fn(),
  checkOutReservation: vi.fn(),
  getReservation: vi.fn(),
  getStayReadiness: mocks.readiness,
}));

const reservation = {
  id: "booking-1",
  bookingVersion: 4,
  changeStatus: "NONE",
  status: "CONFIRMED",
  occupantRegistration: { registeredCount: 1 },
  paymentSummary: { balanceDue: "0.00" },
  unitAssignments: [],
} as unknown as StaffReservation;

const readiness = {
  evaluatedAt: "2026-10-14T02:00:00.000Z",
  checkIn: { eligible: false, blockers: [], warnings: [], rooms: [] },
  checkOut: { eligible: false, blockers: [], rooms: [] },
  occupantRegistration: { registeredCount: 1, expectedCount: 1 },
  paymentSummary: { balanceDue: "0.00" },
  schedule: {
    scheduledCheckInAt: "2026-10-14T03:00:00.000Z",
    scheduledCheckOutAt: "2026-10-14T04:00:00.000Z",
  },
};

beforeEach(() => {
  mocks.readiness.mockReset().mockResolvedValue(readiness);
});

afterEach(cleanup);

describe("StayOperations", () => {
  it("reloads readiness when a related mutation invalidates the snapshot", async () => {
    const view = render(
      <StayOperations
        reservation={reservation}
        onUpdated={vi.fn()}
        refreshKey={0}
      />,
    );

    await waitFor(() => expect(mocks.readiness).toHaveBeenCalledTimes(1));

    view.rerender(
      <StayOperations
        reservation={reservation}
        onUpdated={vi.fn()}
        refreshKey={1}
      />,
    );

    await waitFor(() => expect(mocks.readiness).toHaveBeenCalledTimes(2));
  });

  it("shows pending housekeeping as a warning without hiding check-in", async () => {
    mocks.readiness.mockResolvedValueOnce({
      ...readiness,
      checkIn: {
        eligible: true,
        blockers: [],
        warnings: ["HOUSEKEEPING_PENDING"],
        rooms: [],
      },
    });

    render(
      <StayOperations
        reservation={reservation}
        onUpdated={vi.fn()}
        refreshKey={0}
      />,
    );

    expect(
      await screen.findByText(
        "Housekeeping is still pending for an assigned room. The guest may check in while the task continues.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Check in guest" }),
    ).toBeInTheDocument();
  });
});
