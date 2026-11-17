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
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FrontDeskView } from "@/app/(dashboard)/front-desk/components/front-desk-view";
import type { StaffReservation } from "@/lib/reservations/types";
import { bookingRequestFixture } from "./payment-phase1-fixtures";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  push: vi.fn(),
  permissions: ["reservations:check-in", "reservations:check-out"],
  queueTotals: {
    Arrivals: 0,
    "Active stays": 0,
    "Overdue stays": 0,
  },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
vi.mock("@/lib/reservations/reservations-api", () => ({
  listReservations: mocks.list,
}));
vi.mock(
  "@/app/(dashboard)/bookings/components/create-booking-dialog",
  () => {
    const MockCreateBookingDialog = ({
      initialMode,
      onCreated,
      fixedMode,
      presentation,
      onClose,
    }: {
      initialMode?: "advance" | "walk-in";
      fixedMode?: "advance" | "walk-in";
      presentation?: "modal" | "inline";
      onCreated: (booking: StaffReservation) => void;
      onClose: () => void;
    }) => (
      <div
        data-fixed-mode={fixedMode}
        data-presentation={presentation ?? "modal"}
        data-testid="walk-in-booking-form"
      >
        <p>
          {initialMode === "walk-in"
            ? "Walk-in booking form"
            : "Advance booking form"}
        </p>
        <button type="button" onClick={() => onCreated(reservation)}>
          Create paid booking
        </button>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    );
    const MockCreateBookingButton = ({
      onCreated,
      label = "Create booking",
      initialMode = "advance",
      fixedMode,
      initialOpen = false,
    }: {
      onCreated: (booking: StaffReservation) => void;
      label?: string;
      initialMode?: "advance" | "walk-in";
      fixedMode?: "advance" | "walk-in";
      initialOpen?: boolean;
    }) => {
      const [open, setOpen] = useState(initialOpen);
      if (
        !mocks.permissions.includes("reservations:create") ||
        !mocks.permissions.includes("payments:create")
      )
        return null;
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            {label}
          </button>
          {open && (
            <MockCreateBookingDialog
              initialMode={initialMode}
              fixedMode={fixedMode}
              onClose={() => setOpen(false)}
              onCreated={(booking) => {
                setOpen(false);
                onCreated(booking);
              }}
            />
          )}
        </>
      );
    };
    return {
      CreateBookingButton: MockCreateBookingButton,
      CreateBookingDialog: MockCreateBookingDialog,
    };
  },
);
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
const page = (data: StaffReservation[], total = data.length) => ({
  data,
  pagination: {
    page: 1,
    limit: 10,
    total,
    totalPages: total ? 1 : 0,
  },
});
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = [
    "reservations:check-in",
    "reservations:check-out",
    "reservations:create",
    "payments:create",
  ];
  mocks.queueTotals = {
    Arrivals: 5,
    "Active stays": 3,
    "Overdue stays": 2,
  };
  mocks.list.mockImplementation((query) => {
    const view =
      query.status === "CONFIRMED"
        ? "Arrivals"
        : query.overdue === true
          ? "Overdue stays"
          : "Active stays";
    return Promise.resolve(page([reservation], mocks.queueTotals[view]));
  });
});
afterEach(cleanup);
describe("Front Desk queue", () => {
  it("navigates Review to the booking detail page with queue context", async () => {
    render(
      <FrontDeskView
        initialView="Active stays"
        initialPage={2}
        initialLimit={5}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Review" }));
    expect(mocks.push).toHaveBeenCalledWith(
      `/bookings/${reservation.id}?returnTo=${encodeURIComponent("/front-desk?view=Active+stays&page=2&limit=5")}`,
    );
  });

  it("renders positive queue counts and hides zero counts", async () => {
    mocks.queueTotals = {
      Arrivals: 5,
      "Active stays": 0,
      "Overdue stays": 2,
    };
    render(<FrontDeskView />);

    expect(
      await screen.findByRole("tab", { name: "Arrivals (5)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Active stays" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: "Active stays (0)" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Overdue stays (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: "Walk-ins" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Walk-in" }),
    ).toBeInTheDocument();
  });

  it("opens the shared walk-in modal and refreshes queues after creation", async () => {
    render(<FrontDeskView />);

    fireEvent.click(screen.getByRole("button", { name: "Walk-in" }));
    const form = await screen.findByTestId("walk-in-booking-form");
    expect(form).toHaveAttribute("data-presentation", "modal");
    expect(form).toHaveAttribute("data-fixed-mode", "walk-in");
    expect(screen.getByText("Walk-in booking form")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(6));
    expect(
      screen.queryByTestId("walk-in-booking-form"),
    ).not.toBeInTheDocument();
    expect(mocks.list.mock.calls.slice(3)).toEqual(
      expect.arrayContaining([
        [
          expect.objectContaining({
            status: "CONFIRMED",
            from: expect.any(String),
            to: expect.any(String),
          }),
        ],
        [expect.objectContaining({ overdue: false })],
        [expect.objectContaining({ overdue: true })],
      ]),
    );
  });

  it("closes and reopens the modal from the standalone button", async () => {
    render(<FrontDeskView />);

    fireEvent.click(screen.getByRole("button", { name: "Walk-in" }));
    expect(
      await screen.findByTestId("walk-in-booking-form"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(
      screen.queryByTestId("walk-in-booking-form"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Walk-in" }));
    expect(
      await screen.findByTestId("walk-in-booking-form"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(
      screen.queryByTestId("walk-in-booking-form"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Active stays/ }));
    await screen.findByRole("button", { name: "Review" });
    expect(
      screen.queryByTestId("walk-in-booking-form"),
    ).not.toBeInTheDocument();
  });

  it("keeps the selected queue when an earlier request finishes late", async () => {
    let finish!: (value: ReturnType<typeof page>) => void;
    let calls = 0;
    mocks.list.mockImplementation((query) => {
      calls += 1;
      if (calls === 1) {
        return new Promise<ReturnType<typeof page>>((resolve) => {
          finish = resolve;
        });
      }
      const view =
        query.status === "CONFIRMED"
          ? "Arrivals"
          : query.overdue === true
            ? "Overdue stays"
            : "Active stays";
      return Promise.resolve(page([reservation], mocks.queueTotals[view]));
    });
    render(<FrontDeskView />);
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(3));
    fireEvent.click(screen.getByRole("tab", { name: /Overdue stays/ }));
    await screen.findByRole("button", { name: "Review" });
    await act(async () => {
      finish(page([]));
    });
    expect(screen.getByRole("button", { name: "Review" })).toBeVisible();
    expect(mocks.list.mock.calls.slice(-3)).toEqual(
      expect.arrayContaining([
        [expect.objectContaining({ overdue: true })],
      ]),
    );
  });
});
