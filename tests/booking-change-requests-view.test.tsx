// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingChangeRequestsView } from "@/app/(dashboard)/booking-changes/components/booking-change-requests-view";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  list: vi.fn(),
  detail: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));

vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  getBookingChangeRequest: mocks.detail,
  listBookingChangeRequests: mocks.list,
}));

const request = {
  id: "change-1",
  reservationId: "reservation-1",
  kind: "CANCELLATION",
  status: "PENDING",
  source: "GUEST",
  bookingVersion: 4,
  proposal: null,
  feeQuote: {
    version: 1,
    configuredFee: "200.00",
    appliedFee: "200.00",
    refundableBeforeFee: "1000.00",
    revisedCharges: "0.00",
    revisedPayable: "0.00",
    netRefund: "800.00",
    balanceDue: "0.00",
    availablePayments: "1000.00",
  },
  guestReason: "Change of plans",
  guestMessage: null,
  createdAt: "2026-10-14T02:00:00.000Z",
  decidedAt: null,
  settlement: null,
  internalReason: null,
  actorUserId: null,
  waiverReason: null,
};

beforeEach(() => {
  mocks.permissions = ["reservations:review_requests"];
  mocks.list.mockReset().mockResolvedValue({
    data: [request],
    page: 1,
    limit: 10,
    total: 1,
  });
  mocks.detail.mockReset().mockResolvedValue(request);
});

afterEach(cleanup);

describe("BookingChangeRequestsView", () => {
  it("loads the pending queue and opens a read-only server quote detail", async () => {
    render(<BookingChangeRequestsView />);

    expect(await screen.findByText("reservation-1")).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith({
      status: "PENDING",
      page: 1,
      limit: 10,
    });
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Net refund");
    expect(screen.getByRole("status")).toHaveTextContent("read-only");
    expect(mocks.detail).toHaveBeenCalledWith("change-1");
  });

  it("does not query the queue without the review permission", () => {
    mocks.permissions = [];
    render(<BookingChangeRequestsView />);
    expect(
      screen.getByText(/permission to review booking changes/i),
    ).toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
  });
});
