// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor, act } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  PaymentReviewCountsProvider,
  usePaymentReviewCounts,
} from "@/components/layout/payment-review-counts";
const mocks = vi.hoisted(() => ({
  user: { id: "staff", permissions: ["payments:review"] },
  booking: vi.fn(),
  balance: vi.fn(),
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
function Counts() {
  const counts = usePaymentReviewCounts();
  return <div>{JSON.stringify(counts)}</div>;
}
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.permissions = ["payments:review"];
  mocks.booking.mockResolvedValue({ pagination: { total: 23 } });
  mocks.balance.mockResolvedValue({ pagination: { total: 4 } });
});
it("counts all pending receipts using server totals and refreshes after a review", async () => {
  render(
    <PaymentReviewCountsProvider>
      <Counts />
    </PaymentReviewCountsProvider>,
  );
  await screen.findByText('{"booking":23,"balance":4,"total":27}');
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
  mocks.balance.mockResolvedValue({ pagination: { total: 3 } });
  act(() => {
    window.dispatchEvent(new Event("payment-reviews-changed"));
  });
  await screen.findByText('{"booking":23,"balance":3,"total":26}');
});
it("does not report failed totals as zero", async () => {
  mocks.booking.mockRejectedValue(new Error("Unavailable"));
  render(
    <PaymentReviewCountsProvider>
      <Counts />
    </PaymentReviewCountsProvider>,
  );
  await screen.findByText(
    '{"booking":"unavailable","balance":4,"total":"unavailable"}',
  );
});
it("does not request receipts without review permission", async () => {
  mocks.user.permissions = [];
  render(
    <PaymentReviewCountsProvider>
      <Counts />
    </PaymentReviewCountsProvider>,
  );
  await waitFor(() => expect(mocks.booking).not.toHaveBeenCalled());
  expect(mocks.balance).not.toHaveBeenCalled();
});
