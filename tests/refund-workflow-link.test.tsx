// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PaymentLedgerView } from "@/app/(dashboard)/payments/components/payment-ledger-table";
const mocks = vi.hoisted(() => ({
  permissions: ["revenue:read", "payments:read"],
  list: vi
    .fn()
    .mockResolvedValue({
      data: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    }),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));
vi.mock("@/lib/revenue/revenue-api", () => ({
  listRevenueTransactions: mocks.list,
}));
vi.mock("@/app/(dashboard)/payments/components/payment-ledger-view", () => ({
  ReservationPaymentLedgerView: ({
    reservationId,
  }: {
    reservationId?: string;
  }) => <p>Existing reservation payment workflow: {reservationId}</p>,
}));
afterEach(cleanup);
it("opens the existing reservation workflow from a link and returns to the ledger when the query is removed", async () => {
  mocks.permissions = ["revenue:read", "payments:read"];
  const { rerender } = render(
    <PaymentLedgerView reservationId="reservation-1" />,
  );
  await screen.findByText(
    "Existing reservation payment workflow: reservation-1",
  );
  rerender(<PaymentLedgerView reservationId={null} />);
  await waitFor(() =>
    expect(
      screen.queryByText(/Existing reservation payment workflow/),
    ).not.toBeInTheDocument(),
  );
  expect(screen.getByText("Revenue transactions")).toBeVisible();
});
it("does not open reservation payment details without payment-read permission", async () => {
  mocks.permissions = ["revenue:read"];
  render(<PaymentLedgerView reservationId="reservation-1" />);
  await screen.findByText("Revenue transactions");
  expect(
    screen.queryByText(/Existing reservation payment workflow/),
  ).not.toBeInTheDocument();
});
