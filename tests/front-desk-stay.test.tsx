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
import type { StaffReservation } from "@/lib/reservations/types";
import { bookingRequestFixture } from "./payment-phase1-fixtures";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  push: vi.fn(),
  permissions: ["reservations:check-in", "reservations:check-out"],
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
  () => ({
    CreateBookingDialog: ({
      initialMode,
      onCreated,
      fixedMode,
      presentation,
    }: {
      initialMode?: "advance" | "walk-in";
      fixedMode?: "advance" | "walk-in";
      presentation?: "modal" | "inline";
      onCreated: (booking: StaffReservation) => void;
    }) => (
      <div
        data-fixed-mode={fixedMode}
        data-presentation={presentation}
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
      </div>
    ),
  }),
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

  it("renders the shared booking form inline in walk-in mode", async () => {
    render(<FrontDeskView initialView="Walk-ins" />);
    const form = await screen.findByTestId("walk-in-booking-form");
    expect(form).toBeInTheDocument();
    expect(form).toHaveAttribute("data-presentation", "inline");
    expect(form).toHaveAttribute("data-fixed-mode", "walk-in");
    expect(screen.getByText("Walk-in booking form")).toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("shows the success state and resets the form after switching tabs", async () => {
    render(<FrontDeskView initialView="Walk-ins" />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Create paid booking" }),
    );
    expect(
      screen.getByText("Booking made successfully"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${reservation.bookingReference} was created and fully paid.`,
      ),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Book again" }));
    expect(await screen.findByTestId("walk-in-booking-form")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Arrivals" }));
    await screen.findByRole("button", { name: "Review" });
    fireEvent.click(screen.getByRole("tab", { name: "Walk-ins" }));

    expect(await screen.findByTestId("walk-in-booking-form")).toBeInTheDocument();
    expect(
      screen.queryByText("Booking made successfully"),
    ).not.toBeInTheDocument();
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
