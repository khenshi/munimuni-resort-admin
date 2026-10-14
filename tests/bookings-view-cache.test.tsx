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
import { BookingsView } from "@/app/(dashboard)/bookings/components/bookings-view";
import type {
  ReservationList,
  ReservationListQuery,
  StaffReservation,
} from "@/lib/reservations/types";
const mocks = vi.hoisted(() => ({ listReservations: vi.fn() }));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff-1", permissions: [] } }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/reservations/reservations-api", async (original) => ({
  ...(await original<typeof import("@/lib/reservations/reservations-api")>()),
  listReservations: mocks.listReservations,
}));
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const reservation = {
  id: "booking-1",
  bookingReference: "MUNI-CACHE-TEST",
  status: "CONFIRMED",
  contact: { firstName: "Test", lastName: "Guest" },
  package: {
    name: "Day tour",
    type: "DAY_TOUR",
    accommodationRequirements: [],
  },
  stay: { startDate: today, endDate: today },
  deposit: { satisfied: true, requiredAmount: "1000.00" },
  paymentSummary: { balanceDue: "0.00", state: "PAID" },
} as unknown as StaffReservation;
const result: ReservationList = {
  data: [reservation],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
};
afterEach(cleanup);
beforeEach(() => vi.resetAllMocks());
describe("Bookings view switching", () => {
  it("keeps loaded bookings visible while completing the calendar and restores the cached list", async () => {
    let finish!: (value: ReservationList) => void;
    mocks.listReservations.mockImplementation((query: ReservationListQuery) =>
      query.limit === 100
        ? new Promise<ReservationList>((done) => {
            finish = done;
          })
        : Promise.resolve(result),
    );
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    await waitFor(() =>
      expect(mocks.listReservations).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 100 }),
      ),
    );
    const calls = mocks.listReservations.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    expect(screen.getByText("MUNI-CACHE-TEST")).toBeInTheDocument();
    expect(screen.queryByText("Loading reservations…")).not.toBeInTheDocument();
    expect(screen.getByText("Updating calendar…")).toBeInTheDocument();
    expect(mocks.listReservations).toHaveBeenCalledTimes(calls);
    finish(result);
    await waitFor(() =>
      expect(screen.queryByText("Updating calendar…")).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByText("Loading reservations…")).not.toBeInTheDocument();
    expect(mocks.listReservations).toHaveBeenCalledTimes(calls);
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    expect(mocks.listReservations).toHaveBeenCalledTimes(calls);
  });
  it("does not reuse calendar results after changing filters", async () => {
    mocks.listReservations.mockResolvedValue(result);
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    await waitFor(() =>
      expect(mocks.listReservations).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 100 }),
      ),
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Search reservations" }),
      { target: { value: "Different guest" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listReservations).toHaveBeenCalledWith(
        expect.objectContaining({ search: "Different guest", limit: 10 }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    await waitFor(() =>
      expect(mocks.listReservations).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "Different guest", limit: 100 }),
      ),
    );
  });
  it("passes the selected booking type to the backend query", async () => {
    mocks.listReservations.mockResolvedValue(result);
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    fireEvent.change(screen.getByLabelText("Filter by booking type"), {
      target: { value: "OVERNIGHT" },
    });
    await waitFor(() =>
      expect(mocks.listReservations).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: "OVERNIGHT", limit: 10 }),
      ),
    );
  });
  it("preserves date filters when switching to the calendar", async () => {
    mocks.listReservations.mockResolvedValue(result);
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    fireEvent.change(screen.getByLabelText("Start date from"), {
      target: { value: today },
    });
    fireEvent.change(screen.getByLabelText("Start date to"), {
      target: { value: today },
    });
    await waitFor(() =>
      expect(mocks.listReservations).toHaveBeenCalledWith(
        expect.objectContaining({ from: today, to: today, limit: 10 }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    await waitFor(() =>
      expect(mocks.listReservations).toHaveBeenCalledWith(
        expect.objectContaining({ from: today, to: today, limit: 100 }),
      ),
    );
    expect(screen.getByLabelText("Start date from")).toHaveValue(today);
    expect(screen.getByLabelText("Start date to")).toHaveValue(today);
  });
});
