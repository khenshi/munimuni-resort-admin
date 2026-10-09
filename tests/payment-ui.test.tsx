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
import { PaymentLedgerView } from "@/app/(dashboard)/payments/components/payment-ledger-table";
import { PaymentsView } from "@/app/(dashboard)/payments/components/payments-view";
import { PaymentFilters } from "@/app/(dashboard)/payments/components/payment-filters";
const mocks = vi.hoisted(() => ({
  listPaymentLedger: vi.fn(),
  listStaffBookingPaymentRequests: vi.fn(),
  listPaymentSubmissions: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: { id: "staff-1", permissions: ["payments:read", "payments:review"] },
  }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/payments/payment-ledger-api", async (original) => ({
  ...(await original<typeof import("@/lib/payments/payment-ledger-api")>()),
  listPaymentLedger: mocks.listPaymentLedger,
}));
vi.mock("@/lib/booking-payments/booking-payments-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/booking-payments/booking-payments-api")
  >()),
  listStaffBookingPaymentRequests: mocks.listStaffBookingPaymentRequests,
}));
vi.mock("@/lib/payments/payment-submissions-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/payments/payment-submissions-api")
  >()),
  listPaymentSubmissions: mocks.listPaymentSubmissions,
}));
const entry = {
  id: "payment-1",
  paymentId: "payment-1",
  reference: "PAY-001",
  kind: "PAYMENT",
  purpose: "RESERVATION_BALANCE",
  amount: "1250.00",
  method: "CASH",
  occurredAt: "2026-10-09T04:00:00.000Z",
  voidedAt: null,
  voidReason: null,
  note: null,
  externalReference: null,
  recordedBy: "Test Staff",
  reservationId: "reservation-1",
  bookingReference: "MUNI-001",
  contactName: "Test Guest",
};
const pagination = { page: 1, limit: 10, total: 11, totalPages: 2 };
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.listPaymentLedger.mockResolvedValue({
    data: [
      entry,
      {
        ...entry,
        id: "refund-1",
        kind: "REFUND",
        reference: "REF-001",
        bookingReference: "MUNI-002",
        voidedAt: "2026-10-09T05:00:00Z",
        voidReason: "Wrong amount",
      },
    ],
    pagination,
  });
  mocks.listStaffBookingPaymentRequests.mockResolvedValue({
    data: [],
    pagination: { ...pagination, total: 0, totalPages: 0 },
  });
  mocks.listPaymentSubmissions.mockResolvedValue({
    data: [],
    pagination: { ...pagination, total: 0, totalPages: 0 },
  });
});
describe("Payments UI", () => {
  it("opens the ledger with all reservations, shows refunds and uses ten-row pagination", async () => {
    render(<PaymentLedgerView />);
    await screen.findByText("MUNI-001");
    expect(screen.getByText("MUNI-002")).toBeInTheDocument();
    expect(screen.getByText("Refund")).toBeInTheDocument();
    expect(
      within(screen.getByRole("table")).getByText("Voided"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("No transactions match these filters."),
    ).not.toBeInTheDocument();
    expect(mocks.listPaymentLedger).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 10,
        status: undefined,
        kind: undefined,
      }),
    );
    expect(screen.getByRole("combobox", { name: "Rows per page" })).toHaveValue(
      "10",
    );
    fireEvent.click(screen.getByRole("button", { name: "View REF-001" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Wrong amount")).toBeInTheDocument();
    fireEvent.click(
      within(dialog).getAllByRole("button", { name: "Close" })[0],
    );
  });
  it("applies filters on search and resets pagination when applying or clearing", async () => {
    render(<PaymentLedgerView />);
    await screen.findByText("MUNI-001");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(mocks.listPaymentLedger).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
      ),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "MUNI-002" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Method" }), {
      target: { value: "CASH" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Transaction" }), {
      target: { value: "REFUND" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listPaymentLedger).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          search: "MUNI-002",
          method: "CASH",
          kind: "REFUND",
        }),
      ),
    );
    await screen.findByText("MUNI-001");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() =>
      expect(mocks.listPaymentLedger).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          search: undefined,
          method: undefined,
          kind: undefined,
        }),
      ),
    );
  });
  it("uses matching controls and server-side filters in both review tabs", async () => {
    render(<PaymentsView />);
    await waitFor(() =>
      expect(mocks.listStaffBookingPaymentRequests).toHaveBeenCalled(),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "guest@example.test" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Status" }), {
      target: { value: "ALL" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Method" }), {
      target: { value: "E_WALLET" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listStaffBookingPaymentRequests).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "guest@example.test",
          status: "ALL",
          method: "E_WALLET",
          page: 1,
          limit: 10,
        }),
      ),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Legacy proof review" }),
    );
    await waitFor(() =>
      expect(mocks.listPaymentSubmissions).toHaveBeenCalled(),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "MUNI-001" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listPaymentSubmissions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "MUNI-001",
          status: "PENDING",
          page: 1,
          limit: 10,
        }),
      ),
    );
  });
  it("rejects reversed date ranges before applying filters", () => {
    const onApply = vi.fn();
    render(<PaymentFilters statuses={{}} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-10-10" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-10-09" },
    });
    expect(screen.getByLabelText("To")).toBeInvalid();
    fireEvent.submit(document.querySelector("form")!);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "End date must be on or after start date.",
    );
    expect(onApply).not.toHaveBeenCalled();
  });
});
