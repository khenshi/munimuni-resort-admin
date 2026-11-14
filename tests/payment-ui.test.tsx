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
import { PaymentManagementView } from "@/app/(dashboard)/payments/components/payments-view";
import { PaymentFilters } from "@/app/(dashboard)/payments/components/payment-filters";
import { BookingPaymentReviewView } from "@/app/(dashboard)/payments/components/booking-payment-review-view";
import { PaymentRequestLookupView } from "@/app/catalog/payment-request/payment-request-lookup-view";
import { ApiRequestError } from "@/lib/api";
import {
  accountFixture,
  balanceSubmissionFixture,
  bookingRequestFixture,
} from "./payment-phase1-fixtures";
const mocks = vi.hoisted(() => ({
  permissions: ["revenue:read", "payments:read", "payments:review"],
  listRevenueTransactions: vi.fn(),
  getPaymentEvidence: vi.fn(),
  getRefundEvidence: vi.fn(),
  listStaffBookingPaymentRequests: vi.fn(),
  listPaymentSubmissions: vi.fn(),
  getBookingRequest: vi.fn(),
  getBookingChange: vi.fn(),
  getSubmission: vi.fn(),
  approveBooking: vi.fn(),
  approveSubmission: vi.fn(),
  listAccounts: vi.fn(),
  lookup: vi.fn(),
}));
vi.mock("@/lib/payment-accounts/payment-accounts-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/payment-accounts/payment-accounts-api")
  >()),
  listActivePaymentAccounts: mocks.listAccounts,
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({
    user: {
      id: "staff-1",
      permissions: mocks.permissions,
    },
  }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/lib/revenue/revenue-api", async (original) => ({
  ...(await original<typeof import("@/lib/revenue/revenue-api")>()),
  listRevenueTransactions: mocks.listRevenueTransactions,
}));
vi.mock("@/lib/payments/payment-ledger-api", async (original) => ({
  ...(await original<typeof import("@/lib/payments/payment-ledger-api")>()),
  getPaymentEvidence: mocks.getPaymentEvidence,
  getRefundEvidence: mocks.getRefundEvidence,
}));
vi.mock("@/lib/booking-payments/booking-payments-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/booking-payments/booking-payments-api")
  >()),
  listStaffBookingPaymentRequests: mocks.listStaffBookingPaymentRequests,
  getStaffBookingPaymentRequest: mocks.getBookingRequest,
  approveStaffBookingPaymentRequest: mocks.approveBooking,
  lookupBookingPaymentRequest: mocks.lookup,
}));
vi.mock("@/lib/payments/payment-submissions-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/payments/payment-submissions-api")
  >()),
  listPaymentSubmissions: mocks.listPaymentSubmissions,
  getPaymentSubmission: mocks.getSubmission,
  approvePaymentSubmission: mocks.approveSubmission,
}));
vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  getBookingChangeRequest: mocks.getBookingChange,
}));
vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: vi.fn().mockResolvedValue({ status: "CONFIRMED" }),
}));
const entry = {
  id: "transaction-1",
  reference: "PAY-001",
  direction: "IN",
  amount: "1250.00",
  movementAt: "2026-10-09T04:00:00.000Z",
  source: "BOOKING",
  method: "CASH",
  receivingAccountId: null,
  receivingAccountSnapshot: null,
  status: "ACTIVE",
  voidedAt: null,
  includedInTotals: true,
  paymentId: "payment-1",
  paymentReference: "PAY-001",
  externalReference: null,
  hasEvidence: false,
  reservationId: "reservation-1",
  bookingReference: "MUNI-001",
  equipmentRentalId: null,
  rentalReference: null,
};
const pagination = { page: 1, limit: 10, total: 11, totalPages: 2 };
const pendingBooking = {
  ...bookingRequestFixture,
  status: "PENDING_REVIEW",
  inventoryHeld: true,
  receivingAccountId: null,
  receivingAccountSnapshot: null,
  booking: {
    ...bookingRequestFixture.booking,
    contact: { ...bookingRequestFixture.booking.contact, email: null },
  },
};
const pendingBalance = {
  ...balanceSubmissionFixture,
  status: "PENDING",
  method: null,
  receivingAccountId: null,
  receivingAccountSnapshot: null,
  reservation: {
    ...balanceSubmissionFixture.reservation,
    contactEmail: null,
  },
};
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = ["revenue:read", "payments:read", "payments:review"];
  sessionStorage.clear();
  mocks.listAccounts.mockResolvedValue([accountFixture]);
  mocks.listRevenueTransactions.mockResolvedValue({
    currency: "PHP",
    timezone: "Asia/Manila",
    generatedAt: "2026-10-09T04:00:00.000Z",
    filters: { from: null, to: null, source: "ALL", method: null },
    direction: "ALL",
    status: "ALL",
    data: [
      entry,
      {
        ...entry,
        id: "transaction-2",
        direction: "OUT",
        amount: "-1250.00",
        reference: "REF-001",
        bookingReference: "MUNI-002",
        paymentReference: "PAY-002",
        paymentId: "payment-2",
        status: "VOIDED",
        voidedAt: "2026-10-09T05:00:00Z",
        includedInTotals: false,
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
  it.each(["booking", "balance"])(
    "requires explicit account selection, refreshes conflicts and preserves an uncertain identical retry: %s",
    async (kind) => {
      const booking = kind === "booking";
      const pending = booking ? pendingBooking : pendingBalance;
      const approve = booking ? mocks.approveBooking : mocks.approveSubmission;
      const list = booking
        ? mocks.listStaffBookingPaymentRequests
        : mocks.listPaymentSubmissions;
      const get = booking ? mocks.getBookingRequest : mocks.getSubmission;
      const nextAccount = {
        ...accountFixture,
        id: "d5eadfc7-f919-401e-a479-47f967ce4f93",
        institution: "Current bank",
        accountNumber: "0005678",
      };
      const snapshot = {
        institution: "Saved receiving bank",
        method: "BANK_TRANSFER",
        accountName: "Saved holder",
        accountNumber: "0001234",
      };
      list.mockResolvedValue({
        data: [pending],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });
      get.mockResolvedValue(pending);
      mocks.listAccounts
        .mockResolvedValueOnce([accountFixture])
        .mockResolvedValue([nextAccount]);
      approve
        .mockRejectedValueOnce(
          new ApiRequestError({
            status: 409,
            message: "Receiving account is inactive",
          }),
        )
        .mockRejectedValueOnce(
          new ApiRequestError({ status: 0, message: "Connection lost" }),
        )
        .mockResolvedValueOnce({
          ...pending,
          status: "APPROVED",
          method: "BANK_TRANSFER",
          receivingAccountId: nextAccount.id,
          receivingAccountSnapshot: snapshot,
        });
      render(
        booking ? <BookingPaymentReviewView /> : <PaymentManagementView />,
      );
      if (!booking)
        fireEvent.click(
          screen.getByRole("button", { name: /Remaining balance review/ }),
        );
      fireEvent.click(await screen.findByRole("button", { name: "Review" }));
      const dialog = await screen.findByRole("dialog");
      const approvalName = "Approve payment";
      const select = within(dialog).getByRole("combobox", {
        name: "Receiving account",
      });
      await waitFor(() => expect(select).toBeEnabled());
      expect(within(dialog).getByText("No email")).toBeInTheDocument();
      expect(
        within(dialog).getByRole("button", { name: approvalName }),
      ).toBeDisabled();
      expect(approve).not.toHaveBeenCalled();
      fireEvent.change(select, { target: { value: accountFixture.id } });
      fireEvent.click(
        within(dialog).getByRole("button", { name: approvalName }),
      );
      await waitFor(() => expect(mocks.listAccounts).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(select).toBeEnabled());
      expect(select).toHaveValue("");
      expect(
        within(dialog).getByRole("button", { name: approvalName }),
      ).toBeDisabled();
      expect(approve).toHaveBeenCalledExactlyOnceWith(
        pending.id,
        accountFixture.id,
      );
      expect(
        within(select).queryByRole("option", { name: /EXAMPLE-ONLY/ }),
      ).not.toBeInTheDocument();
      fireEvent.change(select, { target: { value: nextAccount.id } });
      fireEvent.click(
        within(dialog).getByRole("button", { name: approvalName }),
      );
      await within(dialog).findByText(/Connection lost/);
      expect(select).toHaveValue(nextAccount.id);
      expect(select).toBeDisabled();
      expect(
        within(dialog).queryByRole("button", { name: "Refresh accounts" }),
      ).not.toBeInTheDocument();
      expect(mocks.listAccounts).toHaveBeenCalledTimes(2);
      fireEvent.click(
        within(dialog).getByRole("button", { name: approvalName }),
      );
      await within(dialog).findByText(
        /Saved receiving bank · Saved holder · 0001234/,
      );
      expect(approve.mock.calls.slice(1)).toEqual([
        [pending.id, nextAccount.id],
        [pending.id, nextAccount.id],
      ]);
      expect(
        within(dialog).queryByRole("button", { name: approvalName }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(["booking", "balance"])(
    "keeps approval unavailable with no accounts and recovers from an account-load failure: %s",
    async (kind) => {
      const booking = kind === "booking";
      const list = booking
        ? mocks.listStaffBookingPaymentRequests
        : mocks.listPaymentSubmissions;
      const get = booking ? mocks.getBookingRequest : mocks.getSubmission;
      list.mockResolvedValue({
        data: [booking ? pendingBooking : pendingBalance],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      });
      get.mockResolvedValue(booking ? pendingBooking : pendingBalance);
      mocks.listAccounts
        .mockRejectedValueOnce(new Error("Unavailable"))
        .mockResolvedValueOnce([])
        .mockResolvedValue([accountFixture]);
      render(
        booking ? <BookingPaymentReviewView /> : <PaymentManagementView />,
      );
      if (!booking)
        fireEvent.click(
          screen.getByRole("button", { name: /Remaining balance review/ }),
        );
      fireEvent.click(await screen.findByRole("button", { name: "Review" }));
      const dialog = await screen.findByRole("dialog");
      const approvalName = "Approve payment";
      await within(dialog).findByText(
        "Payment accounts could not be loaded. Try again.",
      );
      expect(
        within(dialog).getByRole("button", { name: approvalName }),
      ).toBeDisabled();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Refresh accounts" }),
      );
      await within(dialog).findByText(
        "No active receiving accounts. Approval is unavailable.",
      );
      expect(
        within(dialog).getByRole("button", { name: approvalName }),
      ).toBeDisabled();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Refresh accounts" }),
      );
      await waitFor(() =>
        expect(
          within(dialog).getByRole("combobox", { name: "Receiving account" }),
        ).toBeEnabled(),
      );
      fireEvent.change(
        within(dialog).getByRole("combobox", { name: "Receiving account" }),
        { target: { value: accountFixture.id } },
      );
      expect(
        within(dialog).getByRole("button", { name: approvalName }),
      ).toBeEnabled();
    },
  );

  it("looks up a saved request using only its reference and displays saved payment terms", async () => {
    sessionStorage.setItem(
      "munimuni.booking-payment-request",
      JSON.stringify({ reference: "PAYREQ-SAVED", email: "old@example.com" }),
    );
    mocks.lookup.mockResolvedValue({
      ...pendingBooking,
      paymentOption: "DOWNPAYMENT",
      downpaymentPercentage: 50,
      requiredInitialAmount: "600.00",
    });
    render(<PaymentRequestLookupView />);
    expect(screen.getByLabelText(/Request reference/)).toHaveValue(
      "PAYREQ-SAVED",
    );
    expect(
      screen.queryByRole("textbox", { name: /email/i }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Check status" }));
    await screen.findByText("Downpayment (50%)");
    expect(screen.getByText("Required initial amount")).toBeInTheDocument();
    expect(screen.getByText("₱600.00")).toBeInTheDocument();
    expect(screen.getByText("Full booking total")).toBeInTheDocument();
    expect(mocks.lookup).toHaveBeenCalledExactlyOnceWith({
      reference: "PAYREQ-SAVED",
    });
  });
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
    expect(mocks.listRevenueTransactions).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        limit: 10,
        status: undefined,
        direction: undefined,
      }),
    );
    expect(screen.getByRole("combobox", { name: "Rows per page" })).toHaveValue(
      "10",
    );
    fireEvent.click(screen.getByRole("button", { name: "View REF-001" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("No")).toBeInTheDocument();
    fireEvent.click(
      within(dialog).getAllByRole("button", { name: "Close" })[0],
    );
  });
  it("applies filters on search and resets pagination when applying or clearing", async () => {
    render(<PaymentLedgerView />);
    await screen.findByText("MUNI-001");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() =>
      expect(mocks.listRevenueTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 }),
      ),
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Method" }), {
      target: { value: "CASH" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Transaction" }), {
      target: { value: "REFUND" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Source" }), {
      target: { value: "BOOKING" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() =>
      expect(mocks.listRevenueTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          method: "CASH",
          direction: "OUT",
          source: "BOOKING",
        }),
      ),
    );
    await screen.findByText("MUNI-001");
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() =>
      expect(mocks.listRevenueTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          method: undefined,
          direction: undefined,
          source: undefined,
        }),
      ),
    );
  });
  it("does not expose reservation payment history to revenue-only readers", async () => {
    mocks.permissions = ["revenue:read"];
    render(<PaymentLedgerView />);
    await screen.findByText("MUNI-001");
    fireEvent.click(screen.getByRole("button", { name: "View PAY-001" }));
    expect(
      screen.queryByRole("button", { name: "Reservation payments" }),
    ).not.toBeInTheDocument();
  });
  it("uses matching controls and server-side filters in both review tabs", async () => {
    render(<PaymentManagementView />);
    await waitFor(() =>
      expect(mocks.listStaffBookingPaymentRequests).toHaveBeenCalled(),
    );
    expect(
      screen.queryByRole("combobox", { name: "Method" }),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "guest@example.test" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Status" }), {
      target: { value: "ALL" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => {
      const calls = mocks.listStaffBookingPaymentRequests.mock.calls;
      const query = calls[calls.length - 1]?.[0];
      expect(query).toMatchObject({
        search: "guest@example.test",
        status: "ALL",
        page: 1,
        limit: 10,
      });
      expect(query).not.toHaveProperty("method");
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Remaining balance review/ }),
    );
    await waitFor(() =>
      expect(mocks.listPaymentSubmissions).toHaveBeenCalled(),
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Method" }), {
      target: { value: "E_WALLET" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Search" }), {
      target: { value: "MUNI-001" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() =>
      expect(mocks.listPaymentSubmissions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: "MUNI-001",
          status: "PENDING",
          method: "E_WALLET",
          page: 1,
          limit: 10,
        }),
      ),
    );
  });

  it("loads and gates linked booking-change payment proofs", async () => {
    const linked = {
      ...pendingBalance,
      bookingChangeId: "change-1",
      amount: "200.00",
    };
    mocks.listPaymentSubmissions.mockResolvedValue({
      data: [linked],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    mocks.getSubmission.mockResolvedValue(linked);
    mocks.getBookingChange.mockResolvedValue({
      status: "AWAITING_PAYMENT",
      paymentDueAt: "2026-10-15T02:00:00.000Z",
      paymentRequiredAmount: "200.00",
      paymentFullAmount: "5200.00",
    });
    mocks.approveSubmission.mockResolvedValue({
      ...linked,
      status: "APPROVED",
    });

    render(<PaymentManagementView />);
    fireEvent.click(
      screen.getByRole("button", { name: /Remaining balance review/ }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Review" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Linked booking change"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("AWAITING_PAYMENT")).toBeInTheDocument();
    fireEvent.change(
      await within(dialog).findByRole("combobox", {
        name: "Receiving account",
      }),
      { target: { value: accountFixture.id } },
    );
    expect(
      within(dialog).getByRole("button", { name: "Approve payment" }),
    ).toBeEnabled();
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

it("searches loaded transaction references without changing server pagination", async () => {
  render(<PaymentLedgerView />);
  await screen.findByText("MUNI-001");
  fireEvent.change(
    screen.getByRole("searchbox", { name: /Search this page/ }),
    { target: { value: "MUNI-002" } },
  );
  expect(screen.queryByText("MUNI-001")).not.toBeInTheDocument();
  expect(screen.getByText("MUNI-002")).toBeVisible();
  expect(mocks.listRevenueTransactions).toHaveBeenCalledTimes(1);
  fireEvent.change(
    screen.getByRole("searchbox", { name: /Search this page/ }),
    { target: { value: "" } },
  );
  expect(screen.getByText("MUNI-001")).toBeVisible();
});

it("uses consistent transaction date presets while preserving status and type filters", async () => {
  render(<PaymentLedgerView />);
  await screen.findByText("MUNI-001");
  expect(screen.getByRole("button", { name: "This Year" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(mocks.listRevenueTransactions.mock.calls[0][0].from).toMatch(
    /-01-01$/,
  );
  fireEvent.change(screen.getByRole("combobox", { name: "Status" }), {
    target: { value: "VOIDED" },
  });
  fireEvent.change(screen.getByRole("combobox", { name: "Transaction" }), {
    target: { value: "REFUND" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Today" }));
  await waitFor(() => {
    const query = mocks.listRevenueTransactions.mock.calls.at(-1)?.[0];
    expect(query.from).toBe(query.to);
    expect(query).toMatchObject({
      page: 1,
      status: "VOIDED",
      direction: "OUT",
    });
  });
  await screen.findByRole("button", { name: "Apply" });
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  await waitFor(() => {
    const query = mocks.listRevenueTransactions.mock.calls.at(-1)?.[0];
    expect(query.from).toMatch(/-01-01$/);
    expect(query).toMatchObject({
      page: 1,
      status: undefined,
      direction: undefined,
    });
  });
});

it("shows non-cash reference and private evidence in transaction details", async () => {
  mocks.getPaymentEvidence.mockResolvedValue({
    url: "https://media.example/payment-proof",
    expiresAt: "2026-10-09T05:00:00.000Z",
  });
  mocks.listRevenueTransactions.mockResolvedValue({
    currency: "PHP",
    timezone: "Asia/Manila",
    generatedAt: "2026-10-09T04:00:00.000Z",
    filters: { from: null, to: null, source: "ALL", method: null },
    direction: "ALL",
    status: "ALL",
    data: [
      {
        ...entry,
        method: "E_WALLET",
        externalReference: "GCASH-123456",
        hasEvidence: true,
      },
    ],
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });

  render(<PaymentLedgerView />);
  await screen.findByText("MUNI-001");
  fireEvent.click(screen.getByRole("button", { name: "View PAY-001" }));

  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("GCASH-123456")).toBeInTheDocument();
  expect(mocks.getPaymentEvidence).toHaveBeenCalledWith("payment-1");
  expect(
    await within(dialog).findByLabelText("Payment evidence"),
  ).toHaveAttribute("data", "https://media.example/payment-proof");
});
