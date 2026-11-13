// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FrontDeskView } from "@/app/(dashboard)/front-desk/components/front-desk-view";
import { ApiRequestError } from "@/lib/api";
import type { StaffReservation, StayReadiness } from "@/lib/reservations/types";
import { bookingRequestFixture } from "./payment-phase1-fixtures";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  get: vi.fn(),
  readiness: vi.fn(),
  checkIn: vi.fn(),
  checkOut: vi.fn(),
  permissions: ["reservations:check-in", "reservations:check-out"],
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
vi.mock("@/lib/reservations/reservations-api", () => ({
  listReservations: mocks.list,
  getReservation: mocks.get,
  getStayReadiness: mocks.readiness,
  checkInReservation: mocks.checkIn,
  checkOutReservation: mocks.checkOut,
}));
vi.mock("@/app/(dashboard)/bookings/components/reservation-occupants", () => ({
  ReservationOccupants: () => <p>Guest information</p>,
}));
vi.mock("@/app/(dashboard)/bookings/components/reservation-actions", () => ({
  ReservationActions: () => null,
}));
vi.mock(
  "@/app/(dashboard)/bookings/components/reservation-revision-history",
  () => ({
    ReservationRevisionHistory: () => null,
  }),
);
vi.mock(
  "@/app/(dashboard)/bookings/components/reservation-payment-proofs",
  () => ({
    ReservationPaymentProofs: () => null,
  }),
);
const reservation: StaffReservation = {
  ...bookingRequestFixture.booking,
  package: {
    ...bookingRequestFixture.booking.package,
    type: "DAY_TOUR",
    pricingMode: "PER_PERSON",
  },
  schedule: {
    ...bookingRequestFixture.booking.schedule,
    timezone: "Asia/Manila",
  },
  pricing: { ...bookingRequestFixture.booking.pricing, breakdown: null },
  id: "stay-1",
  bookingReference: "MUNI-STAY-1",
  bookingVersion: 1,
  status: "CONFIRMED",
  changeStatus: "NONE",
  lifecycle: {
    checkedInAt: null,
    checkedOutAt: null,
    checkedInByUserId: null,
    checkedOutByUserId: null,
  },
  occupantRegistration: {
    expectedCount: 2,
    registeredCount: 2,
    complete: true,
  },
  paymentSummary: {
    paidAmount: "1200.00",
    refundedAmount: "0.00",
    netPaidAmount: "1200.00",
    balanceDue: "0.00",
    state: "PAID",
  },
  deposit: { percentage: 50, requiredAmount: "600.00", satisfied: true },
  unitAssignments: [],
  internalNotes: null,
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-01T00:00:00Z",
};
const readiness: StayReadiness = {
  reservationId: reservation.id,
  status: "CONFIRMED",
  evaluatedAt: "2026-10-01T01:00:00Z",
  schedule: reservation.schedule,
  overdue: false,
  occupantRegistration: reservation.occupantRegistration,
  paymentSummary: reservation.paymentSummary,
  checkIn: { eligible: true, blockers: [] },
  checkOut: { eligible: true, blockers: [] },
};
const page = (data: StaffReservation[]) => ({
  data,
  pagination: {
    page: 1,
    limit: 10,
    total: data.length,
    totalPages: data.length ? 1 : 0,
  },
});
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = ["reservations:check-in", "reservations:check-out"];
  mocks.list.mockResolvedValue(page([reservation]));
  mocks.get.mockResolvedValue(reservation);
  mocks.readiness.mockResolvedValue(readiness);
});
afterEach(cleanup);
async function review() {
  fireEvent.click(await screen.findByRole("button", { name: "Review" }));
  return screen.findByRole("dialog");
}
describe("Front Desk stay workflow", () => {
  it.each([
    ["CONFIRMED", "check-in", "Check in guest", "CHECKED_IN"],
    ["CHECKED_IN", "check-out", "Check out guest", "CHECKED_OUT"],
  ] as const)(
    "completes %s in place and refreshes the queue",
    async (status, action, label, nextStatus) => {
      mocks.get.mockResolvedValue({ ...reservation, status });
      const mutation = action === "check-in" ? mocks.checkIn : mocks.checkOut;
      mutation.mockResolvedValue({ ...reservation, status: nextStatus });
      render(
        <FrontDeskView
          initialView={status === "CONFIRMED" ? "Arrivals" : "Active stays"}
        />,
      );
      expect(
        screen.queryByRole("link", { name: "Review" }),
      ).not.toBeInTheDocument();
      await review();
      expect(mocks.get).toHaveBeenCalledWith(reservation.id);
      fireEvent.click(await screen.findByRole("button", { name: label }));
      fireEvent.click(
        screen.getByRole("button", { name: `Confirm ${action}` }),
      );
      await waitFor(() =>
        expect(mutation).toHaveBeenCalledWith(reservation.id),
      );
      await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
      expect(screen.getByRole("dialog")).toBeVisible();
      expect(
        screen.getByRole("heading", { name: "Arrivals & departures" }),
      ).toBeVisible();
    },
  );
  it("shows blockers without offering check-in", async () => {
    mocks.readiness.mockResolvedValue({
      ...readiness,
      checkIn: {
        eligible: false,
        blockers: ["UNIT_NOT_CLEAN", "INCOMPLETE_OCCUPANTS"],
      },
    });
    render(<FrontDeskView />);
    await review();
    expect(
      await screen.findByText(/still requires housekeeping/),
    ).toBeVisible();
    expect(screen.getByText("The guest list is incomplete.")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Check in guest" }),
    ).not.toBeInTheDocument();
  });
  it("keeps details readable without stay permissions", async () => {
    mocks.permissions = [];
    render(<FrontDeskView />);
    await review();
    expect(screen.getByText("Guest information")).toBeVisible();
    expect(mocks.readiness).not.toHaveBeenCalled();
    expect(screen.queryByText("Stay readiness")).not.toBeInTheDocument();
  });
  it("refreshes conflicts without automatically resubmitting", async () => {
    mocks.checkIn.mockRejectedValue(
      new ApiRequestError({ status: 409, message: "Conflict" }),
    );
    render(<FrontDeskView />);
    await review();
    fireEvent.click(
      await screen.findByRole("button", { name: "Check in guest" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm check-in" }));
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByText(/Readiness changed before/)).toBeVisible(),
    );
    expect(mocks.get).toHaveBeenCalledTimes(2);
    expect(mocks.checkIn).toHaveBeenCalledTimes(1);
    expect(mocks.readiness.mock.calls.length).toBeGreaterThan(1);
  });
  it("keeps the dialog open during a stay action", async () => {
    let finish!: (value: StaffReservation) => void;
    mocks.checkIn.mockReturnValue(
      new Promise<StaffReservation>((resolve) => {
        finish = resolve;
      }),
    );
    render(<FrontDeskView />);
    await review();
    fireEvent.click(
      await screen.findByRole("button", { name: "Check in guest" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm check-in" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("dialog")).toBeVisible();
    finish({ ...reservation, status: "CHECKED_IN" });
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("reports failed detail loading and allows another attempt", async () => {
    mocks.get.mockRejectedValueOnce(
      new ApiRequestError({ status: 503, message: "Unavailable" }),
    );
    render(<FrontDeskView />);
    fireEvent.click(await screen.findByRole("button", { name: "Review" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "temporarily unavailable",
    );
    await review();
    expect(screen.getByRole("dialog")).toBeVisible();
  });
  it("keeps the selected queue when an earlier request finishes late", async () => {
    let finish!: (value: ReturnType<typeof page>) => void;
    mocks.list.mockReturnValueOnce(
      new Promise<ReturnType<typeof page>>((resolve) => {
        finish = resolve;
      }),
    );
    render(<FrontDeskView />);
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("tab", { name: "Overdue stays" }));
    await screen.findByRole("button", { name: "Review" });
    await act(async () => {
      finish(page([]));
    });
    expect(screen.getByRole("button", { name: "Review" })).toBeVisible();
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ overdue: true }),
    );
  });
});
