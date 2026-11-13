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
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  evidence: vi.fn(),
  getReservation: vi.fn(),
  history: vi.fn(),
  recordRefund: vi.fn(),
  voidPayment: vi.fn(),
  voidRefund: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      permissions: [
        "payments:read",
        "payments:refund",
        "payments:void",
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
  voidPayment: mocks.voidPayment,
  voidRefund: mocks.voidRefund,
}));

vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: mocks.getReservation,
  listReservations: vi.fn(),
}));

vi.mock("@/lib/payment-accounts/payment-accounts-api", () => ({
  listActiveStaffPaymentAccounts: vi.fn().mockResolvedValue([]),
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
  mocks.voidPayment.mockReset().mockResolvedValue(undefined);
  mocks.voidRefund.mockReset().mockResolvedValue(undefined);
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
    expect(
      screen.queryByRole("button", { name: "Void payment" }),
    ).not.toBeInTheDocument();
  });

  it("does not render zero-value settlement placeholders", async () => {
    mocks.history.mockResolvedValue({
      ...ledger,
      refundSettlements: [
        "placeholder-1",
        "placeholder-2",
        "placeholder-3",
      ].map((id) => ({
        ...ledger.refundSettlements[0],
        id,
        changeId: id,
        agreedAmount: "0.00",
        retainedFee: "0.00",
        refundedAmount: "0.00",
        remainingAmount: "0.00",
      })),
      financialAdjustmentsTotal: "0.00",
    });
    render(<ReservationPaymentLedgerView reservationId="reservation-1" />);

    await screen.findByText("Transaction history");
    expect(
      screen.queryByText("Refund obligations and adjustments"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Settlement obligation")).not.toBeInTheDocument();
  });

  it("keeps refund correction available after checkout and refreshes the restored obligation", async () => {
    const restoredLedger = {
      ...ledger,
      paymentSummary: {
        ...ledger.paymentSummary,
        refundedAmount: "0.00",
        netPaidAmount: "1200.00",
      },
      refundSettlements: [
        {
          ...ledger.refundSettlements[0],
          refundedAmount: "0.00",
          remainingAmount: "500.00",
        },
      ],
      payments: [
        {
          ...ledger.payments[0],
          refunds: [
            {
              ...refund,
              voidedAt: "2026-10-15T01:00:00.000Z",
              voidReason: "Incorrect payout record",
              voidedBy: {
                id: "staff-2",
                firstName: "C",
                lastName: "D",
                email: "reviewer@example.com",
              },
            },
          ],
        },
      ],
    };
    mocks.history
      .mockReset()
      .mockResolvedValueOnce(ledger)
      .mockResolvedValueOnce(restoredLedger);
    mocks.getReservation.mockResolvedValue({ status: "CHECKED_OUT" });
    render(<ReservationPaymentLedgerView reservationId="reservation-1" />);

    expect(
      await screen.findByRole("button", { name: "Void refund" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Void refund" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reason" }), {
      target: { value: "Incorrect payout record" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Void refund" }),
    );

    await waitFor(() =>
      expect(mocks.voidRefund).toHaveBeenCalledWith(
        "refund-1",
        "Incorrect payout record",
      ),
    );
    expect(mocks.history).toHaveBeenCalledTimes(2);
    const remaining = screen.getByText("Remaining").parentElement;
    expect(remaining).not.toBeNull();
    expect(within(remaining as HTMLElement).getByText("₱500.00")).toBeVisible();
    const refundRow = screen.getByRole("row", { name: /Refund.*REF-1/ });
    expect(refundRow).toHaveTextContent("Settlement linked");
    expect(refundRow).toHaveTextContent("₱300.00");
    expect(refundRow).toHaveTextContent("Voided");
    expect(refundRow).toHaveTextContent("Incorrect payout record");
    expect(
      within(refundRow).queryByRole("button", { name: "Void refund" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Void payment" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Refund payouts are closed after checkout/),
    ).toBeVisible();
  });

  it("surfaces a refresh recovery action when a correction saves but reload fails", async () => {
    mocks.getReservation.mockResolvedValue({ status: "CHECKED_OUT" });
    mocks.history
      .mockReset()
      .mockResolvedValueOnce(ledger)
      .mockRejectedValueOnce(
        new ApiRequestError({
          status: 503,
          message: "Payment history unavailable",
        }),
      );
    render(<ReservationPaymentLedgerView reservationId="reservation-1" />);

    fireEvent.click(await screen.findByRole("button", { name: "Void refund" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reason" }), {
      target: { value: "Incorrect payout record" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Void refund" }),
    );

    expect(
      await screen.findByText(
        /financial change was saved, but payment history could not be refreshed/i,
      ),
    ).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Payment service is temporarily unavailable.",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload" })).toBeVisible();
    mocks.history.mockResolvedValueOnce({
      ...ledger,
      refundSettlements: [
        {
          ...ledger.refundSettlements[0],
          refundedAmount: "0.00",
          remainingAmount: "500.00",
        },
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    await waitFor(() => expect(mocks.history).toHaveBeenCalledTimes(3));
    const refreshedRemaining = screen.getByText("Remaining").parentElement;
    expect(refreshedRemaining).not.toBeNull();
    expect(
      within(refreshedRemaining as HTMLElement).getByText("₱500.00"),
    ).toBeVisible();
  });

  it("allows a payment correction after checkout when no settlement blocker remains", async () => {
    const clearLedger = {
      ...ledger,
      refundSettlements: [],
      financialAdjustmentsTotal: "0.00",
      payments: [{ ...ledger.payments[0], refunds: [] }],
    };
    mocks.getReservation.mockResolvedValue({ status: "CHECKED_OUT" });
    mocks.history.mockReset().mockResolvedValue(clearLedger);
    render(<ReservationPaymentLedgerView reservationId="reservation-1" />);

    fireEvent.click(await screen.findByRole("button", { name: "Void payment" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reason" }), {
      target: { value: "Incorrect payment record" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Void payment" }),
    );

    await waitFor(() =>
      expect(mocks.voidPayment).toHaveBeenCalledWith(
        "payment-1",
        "Incorrect payment record",
      ),
    );
  });
});
