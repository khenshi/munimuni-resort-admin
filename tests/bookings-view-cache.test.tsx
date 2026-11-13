// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingsView } from "@/app/(dashboard)/bookings/components/bookings-view";
import { balanceSubmissionFixture } from "./payment-phase1-fixtures";
import type {
  UnifiedBookingItem,
  UnifiedBookingList,
  UnifiedBookingListQuery,
} from "@/lib/bookings/types";

const mocks = vi.hoisted(() => ({
  listBookings: vi.fn(),
  listReceipts: vi.fn(),
  push: vi.fn(),
  permissions: [] as string[],
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff-1", permissions: mocks.permissions } }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/lib/bookings/bookings-api", async (original) => ({
  ...(await original<typeof import("@/lib/bookings/bookings-api")>()),
  listBookings: mocks.listBookings,
}));
vi.mock("@/lib/payments/payment-submissions-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/payments/payment-submissions-api")
  >()),
  listPaymentSubmissions: mocks.listReceipts,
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

const balanceDueBooking: UnifiedBookingItem = {
  ...booking,
  key: "reservation:booking-due",
  id: "booking-due",
  reservationId: "booking-due",
  reference: "MUNI-BALANCE-DUE",
  paymentSummary: {
    ...booking.paymentSummary!,
    paidAmount: "999.99",
    netPaidAmount: "999.99",
    balanceDue: "0.01",
    state: "PARTIALLY_PAID",
  },
  balanceDue: "0.01",
};

const result: UnifiedBookingList = {
  data: [booking, pendingRequest],
  pagination: { page: 1, limit: 10, total: 2, totalPages: 1 },
};

afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = [];
});

describe("Bookings view switching", () => {
  it("renders reservation and unapproved payment-request rows together", async () => {
    mocks.listBookings.mockResolvedValue(result);
    render(<BookingsView />);
    expect(await screen.findByText("MUNI-CACHE-TEST")).toBeInTheDocument();
    expect(screen.getByText("PAYREQ-CACHE-TEST")).toBeInTheDocument();
    expect(screen.getByText("Booking payment request")).toBeInTheDocument();
    expect(screen.getAllByText("Pending review").length).toBeGreaterThan(1);
    expect(mocks.listReceipts).not.toHaveBeenCalled();
  });

  it("exposes the payment-due filter using the authoritative balance queue", async () => {
    mocks.listBookings.mockResolvedValue({
      ...result,
      data: [booking, balanceDueBooking, pendingRequest],
      pagination: { page: 1, limit: 10, total: 3, totalPages: 1 },
    });
    render(<BookingsView />);
    await screen.findByText(booking.reference);

    fireEvent.change(screen.getByLabelText("Filter by payment status"), {
      target: { value: "DUE" },
    });

    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenLastCalledWith(
        expect.objectContaining({
          source: "RESERVATION",
          page: 1,
          limit: 100,
        }),
      ),
    );
    expect(
      await screen.findByText(balanceDueBooking.reference),
    ).toBeInTheDocument();
    expect(screen.queryByText(booking.reference)).not.toBeInTheDocument();
    expect(
      screen.queryByText(pendingRequest.reference),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Queue: Outstanding balances")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by payment status"), {
      target: { value: "" },
    });
    expect(await screen.findByText(booking.reference)).toBeInTheDocument();
    expect(screen.getByText(pendingRequest.reference)).toBeInTheDocument();
    expect(
      screen.queryByText("Queue: Outstanding balances"),
    ).not.toBeInTheDocument();
  });

  it("renders a day tour only on its arrival date when its end date is later", async () => {
    const nextDay = new Date(`${today}T00:00:00.000Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    const nextDayValue = nextDay.toISOString().slice(0, 10);
    mocks.listBookings.mockResolvedValue({
      ...result,
      data: [
        {
          ...booking,
          stay: { ...booking.stay, endDate: nextDayValue },
        },
        {
          ...pendingRequest,
          stay: { ...pendingRequest.stay, endDate: nextDayValue },
        },
      ],
    });
    render(<BookingsView />);
    await screen.findByText(booking.reference);
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));

    expect(await screen.findAllByText("Day tour · Test Guest")).toHaveLength(1);
    expect(await screen.findAllByText("Check-in · Pending Guest")).toHaveLength(
      1,
    );
    expect(
      await screen.findAllByText("Check-out · Pending Guest"),
    ).toHaveLength(1);
  });

  it("uses the existing payment subtext for a pending receipt found on a later page", async () => {
    mocks.permissions = ["payments:review"];
    mocks.listBookings.mockResolvedValue(result);
    mocks.listReceipts
      .mockResolvedValueOnce({
        data: [{ ...balanceSubmissionFixture, status: "PENDING" }],
        pagination: { totalPages: 2 },
      })
      .mockResolvedValueOnce({
        data: [
          {
            ...balanceSubmissionFixture,
            status: "PENDING",
            reservation: {
              ...balanceSubmissionFixture.reservation,
              id: booking.reservationId,
            },
          },
        ],
        pagination: { totalPages: 2 },
      });
    render(<BookingsView />);
    const indicator = await screen.findByText("Receipt awaiting review");
    const row = screen.getByText(booking.reference).closest("tr")!;
    const payment = within(row).getAllByRole("cell")[5];
    expect(payment.children).toHaveLength(2);
    expect(payment.firstElementChild).toHaveTextContent("₱0.00 due");
    expect(payment.lastElementChild).toBe(indicator);
    expect(indicator).toHaveClass("truncate", "text-warning");
    expect(within(row).queryByText("paid")).not.toBeInTheDocument();
    expect(mocks.listReceipts).toHaveBeenNthCalledWith(2, {
      status: "PENDING",
      page: 2,
      limit: 100,
    });
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    await screen.findByText("Day tour · Test Guest");
    expect(
      screen.getByRole("list", { name: `Bookings for ${today}` }),
    ).toHaveClass("max-h-48", "overflow-y-auto");
    fireEvent.click(screen.getByRole("button", { name: "List view" }));
    await screen.findByText("Receipt awaiting review");
    expect(mocks.listReceipts).toHaveBeenCalledTimes(2);
  });

  it("keeps normal subtext for reviewed or unrelated receipts and new booking requests", async () => {
    mocks.permissions = ["payments:review"];
    mocks.listBookings.mockResolvedValue(result);
    mocks.listReceipts.mockResolvedValue({
      data: [
        {
          ...balanceSubmissionFixture,
          status: "APPROVED",
          reservation: {
            ...balanceSubmissionFixture.reservation,
            id: booking.reservationId,
          },
        },
        { ...balanceSubmissionFixture, status: "PENDING" },
      ],
      pagination: { totalPages: 1 },
    });
    render(<BookingsView />);
    await screen.findByText(booking.reference);
    await waitFor(() => expect(mocks.listReceipts).toHaveBeenCalledOnce());
    expect(
      screen.queryByText("Receipt awaiting review"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("paid")).toBeInTheDocument();
    expect(screen.getByText("Submitted")).toBeInTheDocument();
  });

  it("clears the indicator when booking updates refresh a reviewed receipt", async () => {
    mocks.permissions = ["payments:review"];
    mocks.listBookings.mockResolvedValue(result);
    mocks.listReceipts
      .mockResolvedValueOnce({
        data: [
          {
            ...balanceSubmissionFixture,
            status: "PENDING",
            reservation: {
              ...balanceSubmissionFixture.reservation,
              id: booking.reservationId,
            },
          },
        ],
        pagination: { totalPages: 1 },
      })
      .mockResolvedValue({ data: [], pagination: { totalPages: 0 } });
    render(<BookingsView />);
    await screen.findByText("Receipt awaiting review");
    act(() => window.dispatchEvent(new Event("munimuni-unit-deactivated")));
    await waitFor(() =>
      expect(
        screen.queryByText("Receipt awaiting review"),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText("paid")).toBeInTheDocument();
    expect(mocks.listReceipts).toHaveBeenCalledTimes(2);
  });

  it("uses the same subtext line for failed receipt checks and recovers on refresh", async () => {
    mocks.permissions = ["payments:review"];
    mocks.listBookings.mockResolvedValue(result);
    mocks.listReceipts
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ data: [], pagination: { totalPages: 0 } });
    render(<BookingsView />);
    const unavailable = await screen.findByText("Receipt check unavailable");
    expect(unavailable.parentElement!.children).toHaveLength(2);
    act(() => window.dispatchEvent(new Event("munimuni-unit-deactivated")));
    await waitFor(() =>
      expect(
        screen.queryByText("Receipt check unavailable"),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText("paid")).toBeInTheDocument();
  });

  it("ignores a late receipt check after a newer booking refresh", async () => {
    mocks.permissions = ["payments:review"];
    mocks.listBookings.mockResolvedValue(result);
    let finish!: (value: unknown) => void;
    mocks.listReceipts
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      )
      .mockResolvedValue({ data: [], pagination: { totalPages: 0 } });
    render(<BookingsView />);
    await screen.findByText(booking.reference);
    act(() => window.dispatchEvent(new Event("munimuni-unit-deactivated")));
    await waitFor(() => expect(mocks.listReceipts).toHaveBeenCalledTimes(2));
    await act(async () =>
      finish({
        data: [
          {
            ...balanceSubmissionFixture,
            status: "PENDING",
            reservation: {
              ...balanceSubmissionFixture.reservation,
              id: booking.reservationId,
            },
          },
        ],
        pagination: { totalPages: 1 },
      }),
    );
    expect(
      screen.queryByText("Receipt awaiting review"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("paid")).toBeInTheDocument();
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
