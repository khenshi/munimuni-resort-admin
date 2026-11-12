// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RefundReviewView } from "@/app/(dashboard)/payments/components/refund-review-view";
const mocks = vi.hoisted(() => ({
  permissions: [
    "reservations:review_requests",
    "reservations:read",
    "payments:read",
    "revenue:read",
  ],
  load: vi.fn(),
  summary: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
vi.mock("@/lib/payments/refund-review", async (original) => ({
  ...(await original<typeof import("@/lib/payments/refund-review")>()),
  loadRefundReview: mocks.load,
}));
vi.mock("@/lib/revenue/revenue-api", () => ({
  getRevenueSummary: mocks.summary,
}));
const row = {
  id: "settlement-1",
  reservationId: "reservation-1",
  guestName: "Guest One",
  bookingReference: "MUNI-1",
  agreedAmount: "900.00",
  refundedAmount: "300.00",
  remainingAmount: "600.00",
  reason: "Cancellation",
  checkedOut: false,
  detailsUnavailable: false,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.permissions = [
    "reservations:review_requests",
    "reservations:read",
    "payments:read",
    "revenue:read",
  ];
  mocks.load.mockResolvedValue([
    row,
    {
      ...row,
      id: "settlement-2",
      guestName: "Guest Two",
      bookingReference: "MUNI-2",
      refundedAmount: "900.00",
      remainingAmount: "0.00",
      checkedOut: true,
    },
  ]);
  mocks.summary.mockResolvedValue({
    cumulative: {
      outstandingAgreedRefunds: "600.00",
      asOf: "2026-10-26T00:00:00Z",
    },
  });
});
afterEach(cleanup);
it("shows recorded outstanding amounts, booking links, mobile cards and fully-refunded status filtering", async () => {
  render(<RefundReviewView />);
  const table = await screen.findByRole("table");
  expect(within(table).getByText("MUNI-1")).toBeInTheDocument();
  expect(within(table).queryByText("MUNI-2")).not.toBeInTheDocument();
  const actionGroup = within(table).getByRole("group", {
    name: "Actions for MUNI-1",
  });
  expect(
    within(actionGroup).getByRole("link", { name: "View Booking" }),
  ).toHaveAttribute("href", "/bookings?reservationId=reservation-1");
  expect(
    within(actionGroup).getByRole("link", { name: "Reservation payments" }),
  ).toHaveAttribute(
    "href",
    "/payments?view=ledger&reservationId=reservation-1",
  );
  expect(actionGroup).toHaveClass("rounded-full", "border");
  expect(screen.getAllByText("Partially Refunded").length).toBeGreaterThan(1);
  expect(
    screen.queryByRole("button", { name: /Record refund|Approve refund/ }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Refund status"), {
    target: { value: "Fully Refunded" },
  });
  expect(
    within(screen.getByRole("table")).getByText("MUNI-2"),
  ).toBeInTheDocument();
  expect(
    screen.getAllByText(/recording refund payouts is closed/).length,
  ).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText("Refund status"), {
    target: { value: "ALL" },
  });
  fireEvent.change(screen.getByLabelText("Search refunds"), {
    target: { value: "guest one" },
  });
  expect(
    within(screen.getByRole("table")).queryByText("MUNI-2"),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText(
      "Verify whether the guest has already received the refund before recording another payment.",
    ),
  ).toBeVisible();
});
it("keeps permission checks and avoids requesting unauthorized queue data", () => {
  mocks.permissions = ["payments:review"];
  render(<RefundReviewView />);
  expect(
    screen.getByText("Refund details unavailable with your access"),
  ).toBeVisible();
  expect(mocks.load).not.toHaveBeenCalled();
  expect(mocks.summary).not.toHaveBeenCalled();
});
it("keeps the pending refund summary in a loading state until data settles", async () => {
  let finishLoad!: () => void;
  mocks.load.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishLoad = () => resolve([]);
      }),
  );
  render(<RefundReviewView />);
  expect(screen.getByText("Loading refund obligations…")).toBeVisible();
  expect(screen.queryByText("Unavailable")).not.toBeInTheDocument();
  finishLoad();
  await screen.findByText("No outstanding refund obligations");
});
it("handles load failure and retry without showing fake zero obligations", async () => {
  mocks.load.mockRejectedValueOnce(new Error("Unavailable"));
  render(<RefundReviewView />);
  await screen.findByRole("alert");
  expect(screen.getByText("Unavailable")).toBeVisible();
  expect(
    screen.queryByText("No outstanding refund obligations"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("table");
});
it("shows an empty state and an explicit unavailable-total state independently", async () => {
  mocks.load.mockResolvedValue([]);
  mocks.summary.mockRejectedValue(new Error("Unavailable"));
  render(<RefundReviewView />);
  await screen.findByText("No outstanding refund obligations");
  expect(screen.getByText(/Outstanding total unavailable/)).toBeVisible();
});
