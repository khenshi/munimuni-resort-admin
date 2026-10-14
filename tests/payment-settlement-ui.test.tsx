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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReservationPaymentLedgerView } from "@/app/(dashboard)/payments/components/payment-ledger-view";

const mocks = vi.hoisted(() => ({
  evidence: vi.fn(),
  getReservation: vi.fn(),
  history: vi.fn(),
  recordRefund: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: [
        "payments:read",
        "payments:refund",
        "reservations:read",
      ],
    },
  }),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/payments/payment-ledger-api", () => ({
  getPaymentHistory: mocks.history,
  getRefundEvidence: mocks.evidence,
  recordPayment: vi.fn(),
  recordRefund: mocks.recordRefund,
  voidPayment: vi.fn(),
  voidRefund: vi.fn(),
}));

vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: mocks.getReservation,
  listReservations: vi.fn(),
}));

const refund = {
  id: "refund-1",
  reference: "REF-1",
  amount: "300.00",
  method: "CASH",
  externalReference: null,
  reason: "Settlement payout",
  settlementId: "settlement-1",
  hasEvidence: true,
  refundedAt: "2026-10-14T01:00:00.000Z",
  recordedBy: {
    id: "staff-1",
    firstName: "A",
    lastName: "B",
    email: "staff@example.com",
  },
  createdAt: "2026-10-14T01:00:00.000Z",
  voidedAt: null,
  voidReason: null,
  voidedBy: null,
};
const ledger = {
  reservation: {
    id: "reservation-1",
    bookingReference: "MUNI-1",
    totalAmount: "1200.00",
  },
  paymentSummary: {
    paidAmount: "1200.00",
    refundedAmount: "300.00",
    netPaidAmount: "900.00",
    balanceDue: "0.00",
    state: "PAID",
  },
  refundSettlements: [
    {
      id: "settlement-1",
      changeId: "change-1",
      agreedAmount: "500.00",
      retainedFee: "100.00",
      refundedAmount: "300.00",
      remainingAmount: "200.00",
    },
  ],
  financialAdjustmentsTotal: "-50.00",
  payments: [
    {
      id: "payment-1",
      reference: "PAY-1",
      amount: "1200.00",
      method: "CASH",
      receivingAccountId: null,
      receivingAccountSnapshot: null,
      externalReference: null,
      note: null,
      receivedAt: "2026-10-14T00:00:00.000Z",
      recordedBy: {
        id: "staff-1",
        firstName: "A",
        lastName: "B",
        email: "staff@example.com",
      },
      refunds: [refund],
      createdAt: "2026-10-14T00:00:00.000Z",
      voidedAt: null,
      voidReason: null,
      voidedBy: null,
    },
  ],
};

beforeEach(() => {
  mocks.evidence.mockReset().mockResolvedValue({
    url: "https://example.com/private-refund-proof",
    expiresAt: "2026-10-14T01:05:00.000Z",
  });
  mocks.getReservation.mockReset().mockResolvedValue({ status: "CONFIRMED" });
  mocks.history.mockReset().mockResolvedValue(ledger);
  mocks.recordRefund.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

describe("ReservationPaymentLedgerView settlement workflow", () => {
  it("requires settlement linkage, records a refund, and opens private evidence", async () => {
    render(<ReservationPaymentLedgerView reservationId="reservation-1" />);

    expect(
      await screen.findByText("Refund obligations and adjustments"),
    ).toBeVisible();
    expect(screen.getByText("Financial adjustments: ₱-50.00")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Refund" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Amount" }), {
      target: { value: "200.00" },
    });
    fireEvent.change(
      within(dialog).getByRole("combobox", { name: "Refund settlement" }),
      { target: { value: "settlement-1" } },
    );
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reason" }), {
      target: { value: "Completed payout" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Record refund" }),
    );

    await waitFor(() =>
      expect(mocks.recordRefund).toHaveBeenCalledWith("payment-1", {
        amount: "200.00",
        method: "CASH",
        externalReference: null,
        reason: "Completed payout",
        refundedAt: expect.any(String),
        settlementId: "settlement-1",
        idempotencyKey: expect.any(String),
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "View evidence" }));
    expect(
      await screen.findByRole("link", { name: "Open refund evidence" }),
    ).toHaveAttribute("href", "https://example.com/private-refund-proof");
    expect(mocks.evidence).toHaveBeenCalledWith("refund-1");
  });

  it("does not offer new refunds after checkout", async () => {
    mocks.getReservation.mockResolvedValue({ status: "CHECKED_OUT" });
    render(<ReservationPaymentLedgerView reservationId="reservation-1" />);

    expect(
      await screen.findByText(/Refund payouts are closed after checkout/i),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Refund" }),
    ).not.toBeInTheDocument();
  });
});
