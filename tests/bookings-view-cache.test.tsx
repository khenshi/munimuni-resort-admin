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
  UnifiedBookingItem,
  UnifiedBookingList,
  UnifiedBookingListQuery,
} from "@/lib/bookings/types";

const mocks = vi.hoisted(() => ({ listBookings: vi.fn() }));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff-1", permissions: [] } }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/bookings/bookings-api", async (original) => ({
  ...(await original<typeof import("@/lib/bookings/bookings-api")>()),
  listBookings: mocks.listBookings,
}));

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const booking: UnifiedBookingItem = {
  key: "reservation:booking-1",
  source: "RESERVATION",
  id: "booking-1",
  reservationId: "booking-1",
  bookingPaymentRequestId: null,
  reference: "MUNI-CACHE-TEST",
  status: "CONFIRMED",
  reservationStatus: "CONFIRMED",
  requestStatus: null,
  verificationState: "VERIFIED",
  paymentOption: "FULL",
  requiredInitialAmount: "1000.00",
  submittedAmount: null,
  paymentSummary: {
    paidAmount: "1000.00",
    refundedAmount: "0.00",
    netPaidAmount: "1000.00",
    balanceDue: "0.00",
    state: "PAID",
  },
  balanceDue: "0.00",
  inventoryHeld: true,
  units: [],
  package: {
    id: "package-1",
    name: "Day tour",
    type: "DAY_TOUR",
    pricingMode: "PER_PERSON",
  },
  stay: { startDate: today, endDate: today, guestCount: 2 },
  contact: {
    firstName: "Test",
    lastName: "Guest",
    email: "test@example.com",
    phone: "+639171234567",
  },
  createdAt: "2026-10-16T08:00:00.000Z",
  submittedAt: null,
};

const pendingRequest: UnifiedBookingItem = {
  key: "booking-payment-request:request-1",
  source: "BOOKING_PAYMENT_REQUEST",
  id: "request-1",
  reservationId: null,
  bookingPaymentRequestId: "request-1",
  reference: "PAYREQ-CACHE-TEST",
  status: "PENDING",
  reservationStatus: null,
  requestStatus: "PENDING_REVIEW",
  verificationState: "PENDING_REVIEW",
  paymentOption: "FULL",
  requiredInitialAmount: "1200.00",
  submittedAmount: "1200.00",
  paymentSummary: null,
  balanceDue: null,
  inventoryHeld: true,
  units: [],
  package: {
    id: "package-2",
    name: "Basic Overnight",
    type: "OVERNIGHT",
    pricingMode: "FIXED",
  },
  stay: { startDate: today, endDate: today, guestCount: 2 },
  contact: {
    firstName: "Pending",
    lastName: "Guest",
    email: "pending@example.com",
    phone: "+639171234568",
  },
  createdAt: "2026-10-15T08:00:00.000Z",
  submittedAt: "2026-10-15T08:00:00.000Z",
};

const result: UnifiedBookingList = {
  data: [booking, pendingRequest],
  pagination: { page: 1, limit: 10, total: 2, totalPages: 1 },
};

afterEach(cleanup);
beforeEach(() => vi.resetAllMocks());

describe("Bookings view switching", () => {
  it("renders reservation and unapproved payment-request rows together", async () => {
    mocks.listBookings.mockResolvedValue(result);
    render(<BookingsView />);
    expect(await screen.findByText("MUNI-CACHE-TEST")).toBeInTheDocument();
    expect(screen.getByText("PAYREQ-CACHE-TEST")).toBeInTheDocument();
    expect(screen.getByText("Booking payment request")).toBeInTheDocument();
    expect(screen.getAllByText("Pending review").length).toBeGreaterThan(1);
  });

  it("keeps loaded bookings visible while completing the calendar and restores the cached list", async () => {
    let finish!: (value: UnifiedBookingList) => void;
    mocks.listBookings.mockImplementation((query: UnifiedBookingListQuery) =>
      query.limit === 100
        ? new Promise<UnifiedBookingList>((done) => {
            finish = done;
          })
        : Promise.resolve(result),
    );
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 100 }),
      ),
    );
    const calls = mocks.listBookings.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    expect(screen.getByText("MUNI-CACHE-TEST")).toBeInTheDocument();
    expect(screen.queryByText("Loading bookings…")).not.toBeInTheDocument();
    expect(screen.getByText("Updating calendar…")).toBeInTheDocument();
    expect(mocks.listBookings).toHaveBeenCalledTimes(calls);
    finish(result);
    await waitFor(() =>
      expect(screen.queryByText("Updating calendar…")).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByText("Loading bookings…")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    expect(mocks.listBookings).toHaveBeenCalledTimes(calls);
  });

  it("does not reuse calendar results after changing filters", async () => {
    mocks.listBookings.mockResolvedValue(result);
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 100 }),
      ),
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Search reservations" }),
      { target: { value: "Different guest" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenCalledWith(
        expect.objectContaining({ search: "Different guest", limit: 10 }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "Different guest", limit: 100 }),
      ),
    );
  });

  it("passes source and booking type to the backend query", async () => {
    mocks.listBookings.mockResolvedValue(result);
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    fireEvent.change(screen.getByLabelText("Filter by source"), {
      target: { value: "RESERVATION" },
    });
    fireEvent.change(screen.getByLabelText("Filter by booking type"), {
      target: { value: "OVERNIGHT" },
    });
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenLastCalledWith(
        expect.objectContaining({
          source: "RESERVATION",
          type: "OVERNIGHT",
          limit: 10,
        }),
      ),
    );
  });

  it("preserves date filters when switching to the calendar", async () => {
    mocks.listBookings.mockResolvedValue(result);
    render(<BookingsView />);
    await screen.findByText("MUNI-CACHE-TEST");
    fireEvent.change(screen.getByLabelText("Start date from"), {
      target: { value: today },
    });
    fireEvent.change(screen.getByLabelText("Start date to"), {
      target: { value: today },
    });
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenCalledWith(
        expect.objectContaining({ from: today, to: today, limit: 10 }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenCalledWith(
        expect.objectContaining({ from: today, to: today, limit: 100 }),
      ),
    );
    expect(screen.getByLabelText("Start date from")).toHaveValue(today);
    expect(screen.getByLabelText("Start date to")).toHaveValue(today);
  });
});
