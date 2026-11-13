// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor, act } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  PaymentReviewCountsProvider,
  ReviewCount,
  usePaymentReviewCounts,
} from "@/components/layout/payment-review-counts";
const mocks = vi.hoisted(() => ({
  user: {
    id: "staff",
    permissions: ["payments:review", "reservations:review_requests"],
  },
  booking: vi.fn(),
  balance: vi.fn(),
  refund: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@/lib/booking-payments/booking-payments-api", () => ({
  listStaffBookingPaymentRequests: mocks.booking,
}));
vi.mock("@/lib/payments/payment-submissions-api", () => ({
  listPaymentSubmissions: mocks.balance,
}));
vi.mock("@/lib/payments/refund-review", () => ({
  countOutstandingRefunds: mocks.refund,
}));
function Counts() {
  const counts = usePaymentReviewCounts();
  return <div>{JSON.stringify(counts)}</div>;
}
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.permissions = ["payments:review", "reservations:review_requests"];
  mocks.booking.mockResolvedValue({ pagination: { total: 23 } });
  mocks.balance.mockResolvedValue({ pagination: { total: 4 } });
  mocks.refund.mockResolvedValue(6);
});
it("counts all review queues and refreshes after a review", async () => {
  render(
    <PaymentReviewCountsProvider>
      <Counts />
    </PaymentReviewCountsProvider>,
  );
  await screen.findByText('{"booking":23,"balance":4,"refund":6,"total":33}');
  expect(mocks.booking).toHaveBeenCalledWith({
    status: "PENDING_REVIEW",
    page: 1,
    limit: 1,
  });
  expect(mocks.balance).toHaveBeenCalledWith({
    status: "PENDING",
    page: 1,
    limit: 1,
  });
  expect(mocks.refund).toHaveBeenCalledTimes(1);
  mocks.balance.mockResolvedValue({ pagination: { total: 3 } });
  mocks.refund.mockResolvedValue(5);
  act(() => {
    window.dispatchEvent(new Event("payment-reviews-changed"));
  });
  await screen.findByText('{"booking":23,"balance":3,"refund":5,"total":31}');
  expect(mocks.refund).toHaveBeenCalledTimes(2);
});
it("does not report failed totals as zero", async () => {
  mocks.booking.mockRejectedValue(new Error("Unavailable"));
  render(
    <PaymentReviewCountsProvider>
      <Counts />
    </PaymentReviewCountsProvider>,
  );
  await screen.findByText(
    '{"booking":"unavailable","balance":4,"refund":6,"total":"unavailable"}',
  );
});
it("does not include an inaccessible refund queue in the sidebar total", async () => {
  mocks.user.permissions = ["payments:review"];
  render(
    <PaymentReviewCountsProvider>
      <Counts />
    </PaymentReviewCountsProvider>,
  );
  await screen.findByText(
    '{"booking":23,"balance":4,"refund":"unavailable","total":27}',
  );
  expect(mocks.refund).not.toHaveBeenCalled();
});
it("does not request review queues without review permission", async () => {
  mocks.user.permissions = [];
  render(
    <PaymentReviewCountsProvider>
      <Counts />
    </PaymentReviewCountsProvider>,
  );
  await waitFor(() => expect(mocks.booking).not.toHaveBeenCalled());
  expect(mocks.balance).not.toHaveBeenCalled();
});

it("hides only zero counts when requested", () => {
  const { rerender } = render(
    <ReviewCount
      value={0}
      itemLabel="booking changes pending"
      hideZero
    />,
  );

  expect(screen.queryByText("0")).not.toBeInTheDocument();

  rerender(
    <ReviewCount
      value={2}
      itemLabel="booking changes pending"
      hideZero
    />,
  );

  expect(screen.getByText("2")).toBeInTheDocument();
});
