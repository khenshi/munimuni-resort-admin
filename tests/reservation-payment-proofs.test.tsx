// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReservationPaymentProofs } from "@/app/(dashboard)/bookings/components/reservation-payment-proofs";
import { ReservationDialog } from "@/app/(dashboard)/bookings/components/reservation-dialog";
import type { StaffReservation } from "@/lib/reservations/types";
import {
  accountFixture,
  balanceSubmissionFixture,
  bookingRequestFixture,
} from "./payment-phase1-fixtures";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  permissions: ["payments:review"],
  list: vi.fn(),
  get: vi.fn(),
  approve: vi.fn(),
  reject: vi.fn(),
  reservation: vi.fn(),
  accounts: vi.fn(),
}));
vi.mock("@/app/(dashboard)/bookings/components/stay-operations", () => ({
  StayOperations: () => <p>Stay readiness</p>,
}));
vi.mock("@/app/(dashboard)/bookings/components/reservation-occupants", () => ({
  ReservationOccupants: () => null,
}));
vi.mock(
  "@/app/(dashboard)/bookings/components/reservation-revision-history",
  () => ({ ReservationRevisionHistory: () => null }),
);
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/payments/payment-submissions-api", () => ({
  listPaymentSubmissions: mocks.list,
  getPaymentSubmission: mocks.get,
  approvePaymentSubmission: mocks.approve,
  rejectPaymentSubmission: mocks.reject,
}));
vi.mock("@/lib/reservations/reservations-api", async (original) => ({
  ...(await original<typeof import("@/lib/reservations/reservations-api")>()),
  getReservation: mocks.reservation,
}));
vi.mock("@/lib/payment-accounts/payment-accounts-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/payment-accounts/payment-accounts-api")
  >()),
  listActivePaymentAccounts: mocks.accounts,
}));

const pending = {
  ...balanceSubmissionFixture,
  status: "PENDING",
  paymentId: null,
  method: null,
  receivingAccountId: null,
  receivingAccountSnapshot: null,
};
const reservationId = pending.reservation.id;
const reloaded = {
  id: reservationId,
  paymentSummary: { balanceDue: "0.00", state: "PAID" },
};
const page = (data: unknown[], totalPages = 1) => ({
  data,
  pagination: { page: 1, limit: 100, total: data.length, totalPages },
});
function setup() {
  const onUpdated = vi.fn();
  const onBusyChange = vi.fn();
  render(
    <ReservationPaymentProofs
      reservationId={reservationId}
      onUpdated={onUpdated}
      onBusyChange={onBusyChange}
    />,
  );
  return { onUpdated, onBusyChange };
}
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = ["payments:review"];
  mocks.list.mockResolvedValue(page([pending]));
  mocks.accounts.mockResolvedValue([accountFixture]);
  mocks.reservation.mockResolvedValue(reloaded);
});
describe("reservation receipt review", () => {
  it(
    "shows stay times in the page booking card without a separate stay schedule card",
    () => {
      const reservation = {
      ...bookingRequestFixture.booking,
      package: {
        ...bookingRequestFixture.booking.package,
        type: "OVERNIGHT",
      },
      id: reservationId,
      bookingReference: pending.reservation.bookingReference,
      status: "CONFIRMED",
      bookingType: "ADVANCE_RESERVATION",
      bookingVersion: 1,
      changeStatus: "NONE",
      deposit: { percentage: 50, requiredAmount: "600.00", satisfied: true },
      paymentSummary: {
        paidAmount: "1200.00",
        refundedAmount: "0.00",
        netPaidAmount: "1200.00",
        balanceDue: "0.00",
        state: "PAID",
      },
      occupantRegistration: {
        expectedCount: 2,
        registeredCount: 2,
        complete: true,
      },
      unitAssignments: [],
      internalNotes: null,
      } as unknown as StaffReservation;

      render(
        <ReservationDialog
          page
          reservation={reservation}
          onUpdated={vi.fn()}
          onClose={vi.fn()}
        />,
      );

      expect(screen.queryByText("Stay schedule")).not.toBeInTheDocument();
      expect(screen.getByText("Arrival").parentElement).toHaveTextContent(
        "8:00 AM",
      );
      expect(screen.getByText("Checkout").parentElement).toHaveTextContent(
        "5:00 PM",
      );
      fireEvent.click(screen.getByRole("tab", { name: "Guests" }));
      expect(
        screen.queryByRole("heading", { name: "Internal notes" }),
      ).not.toBeInTheDocument();
    },
  );

  it("places review below Deposit and balance and refreshes the open booking after approval", async () => {
    const reservation = {
      ...bookingRequestFixture.booking,
      id: reservationId,
      bookingReference: pending.reservation.bookingReference,
      status: "CONFIRMED",
      bookingType: "ADVANCE_RESERVATION",
      bookingVersion: 1,
      changeStatus: "NONE",
      deposit: { percentage: 50, requiredAmount: "600.00", satisfied: true },
      paymentSummary: {
        paidAmount: "600.00",
        refundedAmount: "0.00",
        netPaidAmount: "600.00",
        balanceDue: "600.00",
        state: "PARTIALLY_PAID",
      },
      occupantRegistration: {
        expectedCount: 2,
        registeredCount: 0,
        complete: false,
      },
      unitAssignments: [],
      internalNotes: null,
    } as unknown as StaffReservation;
    const updated = {
      ...reservation,
      paymentSummary: {
        ...reservation.paymentSummary,
        balanceDue: "0.00",
        state: "PAID",
      },
    };
    mocks.reservation.mockResolvedValue(updated);
    let finish!: (value: unknown) => void;
    mocks.approve.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const onClose = vi.fn();
    function Booking() {
      const [value, setValue] = useState(reservation);
      return (
        <ReservationDialog
          reservation={value}
          onUpdated={setValue}
          onClose={onClose}
        />
      );
    }
    render(<Booking />);
    const panel = await screen.findByRole("region", {
      name: "Additional payment receipts",
    });
    expect(panel.closest("header")).toBeNull();
    expect(panel.previousElementSibling).toHaveTextContent(
      "Deposit and balance",
    );
    expect(screen.getByText("PARTIALLY PAID")).toBeInTheDocument();
    await screen.findByRole("option", { name: /Example Wallet/ });
    fireEvent.change(screen.getByLabelText("Receiving account"), {
      target: { value: accountFixture.id },
    });
    fireEvent.click(screen.getByRole("button", { name: "Approve payment" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();
    finish({ ...pending, status: "APPROVED" });
    expect(
      await screen.findByText("PAID", { exact: true }),
    ).toBeInTheDocument();
    expect(screen.queryByText("PARTIALLY PAID")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Refresh receipts" }),
      ).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows private receipt review inline and reloads authoritative totals after approval", async () => {
    let finish!: (value: unknown) => void;
    mocks.approve.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { onUpdated, onBusyChange } = setup();
    expect(
      await screen.findByLabelText("Submitted payment proof"),
    ).toHaveAttribute("data", pending.proof.url);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith({
      status: "PENDING",
      limit: 100,
    });
    const approve = screen.getByRole("button", { name: "Approve payment" });
    expect(approve).toBeDisabled();
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: /Example Wallet/ }),
      ).toBeInTheDocument(),
    );
    fireEvent.change(screen.getByLabelText("Receiving account"), {
      target: { value: accountFixture.id },
    });
    fireEvent.click(approve);
    fireEvent.click(approve);
    expect(mocks.approve).toHaveBeenCalledTimes(1);
    expect(mocks.approve).toHaveBeenCalledWith(pending.id, accountFixture.id);
    expect(onUpdated).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Refresh receipts" }),
    ).toBeDisabled();
    expect(onBusyChange).toHaveBeenCalledWith(true);
    finish({ ...pending, status: "APPROVED" });
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(reloaded));
    expect(
      screen.queryByRole("button", { name: "Approve payment" }),
    ).not.toBeInTheDocument();
  });

  it("requires a rejection reason and reloads the unchanged balance", async () => {
    const unchanged = {
      ...reloaded,
      paymentSummary: { balanceDue: "600.00", state: "PARTIALLY_PAID" },
    };
    mocks.reservation.mockResolvedValue(unchanged);
    mocks.reject.mockResolvedValue({
      ...pending,
      status: "REJECTED",
      rejectionReason: "Reference does not match",
    });
    const { onUpdated } = setup();
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    expect(screen.getByRole("button", { name: "Reject proof" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: " Reference does not match " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reject proof" }));
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(unchanged));
    expect(mocks.reject).toHaveBeenCalledWith(
      pending.id,
      "Reference does not match",
    );
    expect(mocks.approve).not.toHaveBeenCalled();
    expect(screen.getByText("Reference does not match")).toBeInTheDocument();
  });

  it("shows a failed load and allows retry without claiming there are no receipts", async () => {
    mocks.list.mockRejectedValueOnce(new Error("offline"));
    setup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be loaded",
    );
    expect(
      screen.queryByText("No payment receipts awaiting review."),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh receipts" }));
    expect(
      await screen.findByRole("button", { name: "Approve payment" }),
    ).toBeInTheDocument();
  });

  it("loads every pending page and excludes receipts belonging to another reservation", async () => {
    mocks.list
      .mockResolvedValueOnce(
        page(
          [
            {
              ...pending,
              reservation: { ...pending.reservation, id: "other" },
            },
          ],
          2,
        ),
      )
      .mockResolvedValueOnce(page([pending]));
    setup();
    expect(
      await screen.findByLabelText("Submitted payment proof"),
    ).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith({
      status: "PENDING",
      page: 2,
      limit: 100,
    });
    expect(
      screen.queryByRole("group", { name: "Choose a receipt" }),
    ).not.toBeInTheDocument();
  });

  it("reloads a receipt reviewed by another staff member after a conflict", async () => {
    mocks.reject.mockRejectedValue(
      new ApiRequestError({ message: "Already reviewed", status: 409 }),
    );
    mocks.get.mockResolvedValue({ ...pending, status: "APPROVED" });
    setup();
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Mismatch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Reject proof" }));
    await waitFor(() => expect(mocks.get).toHaveBeenCalledWith(pending.id));
    await waitFor(() =>
      expect(mocks.reservation).toHaveBeenCalledWith(reservationId),
    );
    expect(
      screen.queryByRole("button", { name: "Reject proof" }),
    ).not.toBeInTheDocument();
  });

  it("does not load or expose receipts without payment review permission", () => {
    mocks.permissions = [];
    setup();
    expect(
      screen.queryByRole("region", { name: "Additional payment receipts" }),
    ).not.toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.accounts).not.toHaveBeenCalled();
  });
});
