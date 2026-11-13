// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReservationRevisionHistory } from "@/app/(dashboard)/bookings/components/reservation-revision-history";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  list: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));

vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  listReservationRevisions: mocks.list,
}));

beforeEach(() => {
  mocks.permissions = ["reservations:amend"];
  mocks.list.mockReset().mockResolvedValue({
    data: [
      {
        id: "revision-1",
        reservationId: "reservation-1",
        version: 4,
        source: "STAFF",
        actorUserId: "staff-1",
        reason: "Manual correction",
        changeId: null,
        before: { status: "PENDING" },
        after: { status: "CONFIRMED" },
        createdAt: "2026-10-14T02:00:00.000Z",
      },
    ],
  });
});

afterEach(cleanup);

describe("ReservationRevisionHistory", () => {
  it("loads immutable revisions only with amendment permission", async () => {
    render(<ReservationRevisionHistory reservationId="reservation-1" />);

    fireEvent.click(screen.getByRole("button", { name: "View history" }));
    expect(await screen.findByText("Booking updated")).toBeInTheDocument();
    expect(screen.getByText(/Revision 4/)).toHaveTextContent("Staff update");
    expect(screen.getByText("Manual correction")).toBeInTheDocument();
    const statusRow = screen.getByText("Booking status").parentElement;
    expect(statusRow).toBeInTheDocument();
    expect(statusRow).toHaveTextContent("Before:Pending");
    expect(statusRow).toHaveTextContent("After:Confirmed");
    expect(mocks.list).toHaveBeenCalledWith("reservation-1");
  });

  it("renders an initial revision as initial values", async () => {
    mocks.list.mockResolvedValueOnce({
      data: [
        {
          id: "revision-initial",
          reservationId: "reservation-1",
          version: 0,
          source: "INITIAL",
          actorUserId: null,
          reason: "Initial booking snapshot",
          changeId: null,
          before: null,
          after: {
            status: "CONFIRMED",
            package: { name: "Family day pass" },
          },
          createdAt: "2026-10-14T02:00:00.000Z",
        },
      ],
    });

    render(<ReservationRevisionHistory reservationId="reservation-1" />);
    fireEvent.click(screen.getByRole("button", { name: "View history" }));

    expect(await screen.findByText("Booking created")).toBeInTheDocument();
    expect(screen.getByText("Package").parentElement).toHaveTextContent(
      "Family day pass",
    );
    expect(screen.getByText("Booking status").parentElement).toHaveTextContent(
      "Confirmed",
    );
  });

  it("does not render a history control without amendment permission", () => {
    mocks.permissions = [];
    render(<ReservationRevisionHistory reservationId="reservation-1" />);
    expect(
      screen.queryByRole("button", { name: "View history" }),
    ).not.toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
  });
});
