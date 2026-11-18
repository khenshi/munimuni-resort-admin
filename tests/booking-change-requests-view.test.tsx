// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingChangeRequestsView } from "@/app/(dashboard)/booking-changes/components/booking-change-requests-view";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  permissions: [] as string[],
  reservation: vi.fn(),
  staff: vi.fn(),
  approve: vi.fn(),
  dismiss: vi.fn(),
  list: vi.fn(),
  detail: vi.fn(),
  reject: vi.fn(),
  recordPayment: vi.fn(),
  proofs: vi.fn(),
  paymentAccounts: vi.fn(),
}));

vi.mock("@/lib/payments/payment-submissions-api", () => ({
  listPaymentSubmissions: mocks.proofs,
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));

vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  approveBookingChangeRequest: mocks.approve,
  dismissRevisionHold: mocks.dismiss,
  getBookingChangeRequest: mocks.detail,
  listBookingChangeRequests: mocks.list,
  rejectBookingChangeRequest: mocks.reject,
  recordBookingChangePayment: mocks.recordPayment,
}));

vi.mock("@/lib/payment-accounts/payment-accounts-api", () => ({
  listActiveStaffPaymentAccounts: mocks.paymentAccounts,
}));

vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: mocks.reservation,
}));

vi.mock("@/lib/staff/staff-api", () => ({
  getStaff: mocks.staff,
}));

const request = {
  id: "change-1",
  reservationId: "reservation-1",
  kind: "CANCELLATION",
  status: "PENDING",
  source: "GUEST",
  bookingVersion: 4,
  paymentOption: "FULL",
  refundTiming: null,
  paymentRequiredAmount: "0.00",
  paymentFullAmount: "0.00",
  paymentDueAt: null,
  cutoffDays: 2,
  cutoffAt: "2026-10-18T02:00:00.000Z",
  approvedAt: null,
  proposal: null,
  feeQuote: {
    version: 2,
    configuredFee: "200.00",
    appliedFee: "200.00",
    refundableBeforeFee: "1000.00",
    revisedCharges: "0.00",
    revisedPayable: "0.00",
    netRefund: "800.00",
    balanceDue: "0.00",
    availablePayments: "1000.00",
    paymentOption: "FULL",
    depositPercentage: null,
    proposedDownpayment: "0.00",
    requiredPayment: "0.00",
    paymentShortfall: "0.00",
    fullPaymentAmount: "0.00",
    acceptedPaymentAmounts: ["0.00"],
  },
  guestReason: "Change of plans",
  guestMessage: null,
  createdAt: "2026-10-14T02:00:00.000Z",
  decidedAt: null,
  settlement: null,
  internalReason: null,
  actorUserId: null,
  approvedByUserId: null,
  waiverReason: null,
};

beforeEach(() => {
  mocks.permissions = ["reservations:review_requests", "reservations:read"];
  mocks.reservation
    .mockReset()
    .mockResolvedValue({ bookingReference: "MUNI-A1B2C3D4E5F60708" });
  mocks.staff.mockReset().mockResolvedValue({
    firstName: "Mara",
    lastName: "Reyes",
    email: "mara@example.com",
  });
  mocks.approve
    .mockReset()
    .mockResolvedValue({ ...request, status: "APPROVED" });
  mocks.dismiss
    .mockReset()
    .mockResolvedValue({ ...request, status: "REJECTED" });
  mocks.list.mockReset().mockResolvedValue({
    data: [request],
    page: 1,
    limit: 10,
    total: 1,
  });
  mocks.detail.mockReset().mockResolvedValue(request);
  mocks.reject
    .mockReset()
    .mockResolvedValue({ ...request, status: "REJECTED" });
  mocks.recordPayment
    .mockReset()
    .mockResolvedValue({ ...request, status: "APPROVED" });
  mocks.paymentAccounts.mockReset().mockResolvedValue([]);
});

afterEach(cleanup);

describe("BookingChangeRequestsView", () => {
  it("shows the matching pending payment proof and links to its review", async () => {
    mocks.permissions.push("payments:review");
    const awaiting = {
      ...request,
      kind: "AMENDMENT",
      status: "AWAITING_PAYMENT",
    };
    mocks.detail.mockResolvedValue(awaiting);
    mocks.list.mockResolvedValue({
      data: [awaiting],
      page: 1,
      limit: 10,
      total: 1,
    });
    mocks.proofs.mockResolvedValue({
      data: [
        {
          id: "proof-1",
          bookingChangeId: awaiting.id,
          amount: "200.00",
          externalReference: "BANK-123",
          submittedAt: awaiting.createdAt,
        },
      ],
      pagination: { totalPages: 1 },
    });
    render(<BookingChangeRequestsView />);
    await screen.findByText("Payment proof awaiting review");
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    await screen.findByText("Payment reference: BANK-123");
    expect(
      screen.getByRole("link", { name: "Review payment" }),
    ).toHaveAttribute(
      "href",
      "/payment-management?view=proofs&submissionId=proof-1",
    );
  });

  it("lets staff record an accepted booking-change payment", async () => {
    const awaiting = {
      ...request,
      kind: "AMENDMENT",
      status: "AWAITING_PAYMENT",
      paymentRequiredAmount: "200.00",
      paymentFullAmount: "300.00",
      paymentDueAt: "2026-12-01T02:00:00.000Z",
    };
    mocks.permissions.push("payments:create");
    mocks.list.mockResolvedValue({
      data: [awaiting],
      page: 1,
      limit: 10,
      total: 1,
    });
    mocks.detail
      .mockResolvedValueOnce(awaiting)
      .mockResolvedValueOnce({ ...awaiting, status: "APPROVED" });

    render(<BookingChangeRequestsView />);
    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Record payment" }),
    );
    expect(
      await screen.findByText("Booking change payment"),
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Amount" })).toHaveValue(
      "200.00",
    );
    fireEvent.click(screen.getByRole("button", { name: "Record payment" }));

    await waitFor(() =>
      expect(mocks.recordPayment).toHaveBeenCalledWith(
        "change-1",
        expect.objectContaining({
          amount: "200.00",
          method: "CASH",
          idempotencyKey: expect.any(String),
        }),
      ),
    );
    expect(mocks.detail).toHaveBeenCalledWith("change-1");
  });
  it("loads all booking changes by default and approves against the saved server quote", async () => {
    render(<BookingChangeRequestsView />);

    expect(
      await screen.findByText("MUNI-A1B2C3D4E5F60708"),
    ).toBeInTheDocument();
    expect(screen.queryByText("reservation-1")).not.toBeInTheDocument();
    const table = within(
      screen.getByRole("region", { name: "Booking changes table" }),
    ).getByRole("table");
    expect(
      within(table).queryByRole("columnheader", { name: "Version" }),
    ).not.toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith({
      status: undefined,
      page: 1,
      limit: 10,
    });
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Net refund");
    expect(dialog).toHaveTextContent("Booking version");
    fireEvent.click(screen.getByRole("button", { name: "Approve request" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Approved after review" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "Your request was approved." } },
    );
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));
    await waitFor(() =>
      expect(mocks.approve).toHaveBeenCalledWith("change-1", {
        internalReason: "Approved after review",
        guestMessage: "Your request was approved.",
        agreedRefundAmount: "800.00",
        idempotencyKey: expect.any(String),
      }),
    );
    expect(mocks.detail).toHaveBeenCalledWith("change-1");
    expect(mocks.reservation).toHaveBeenCalledTimes(1);
  });

  it("shows the resolved actor in the booking changes table", async () => {
    const staffRequest = {
      ...request,
      source: "STAFF",
      actorUserId: "staff-1",
    };
    mocks.permissions = [
      "reservations:review_requests",
      "reservations:read",
      "users:read",
    ];
    mocks.list.mockResolvedValue({
      data: [staffRequest],
      page: 1,
      limit: 10,
      total: 1,
    });

    render(<BookingChangeRequestsView />);

    const table = within(
      await screen.findByRole("region", { name: "Booking changes table" }),
    ).getByRole("table");
    expect(await within(table).findByText("Mara Reyes")).toBeInTheDocument();
    expect(
      await within(table).findByText("mara@example.com"),
    ).toBeInTheDocument();
    expect(
      within(table).getByText("Staff", { exact: true }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Actor" }),
    ).toBeInTheDocument();
    expect(mocks.staff).toHaveBeenCalledWith("staff-1");
  });

  it("shows the booking contact for guest requests without treating it as an actor account", async () => {
    mocks.reservation.mockResolvedValue({
      bookingReference: "MUNI-A1B2C3D4E5F60708",
      contact: {
        firstName: "Ana",
        lastName: "Santos",
        email: "ana@example.com",
        phone: "09171234567",
      },
    });

    render(<BookingChangeRequestsView />);

    const table = within(
      await screen.findByRole("region", { name: "Booking changes table" }),
    ).getByRole("table");
    expect(await within(table).findByText("Ana Santos")).toBeInTheDocument();
    expect(
      await within(table).findByText("ana@example.com"),
    ).toBeInTheDocument();
    expect(
      within(table).getByText("Guest", { exact: true }),
    ).toBeInTheDocument();
    expect(
      within(table).getByTitle(
        "Booking contact; not a verified request submitter",
      ),
    ).toBeInTheDocument();
  });

  it("does not expose staff identity without users-read permission", async () => {
    const staffRequest = {
      ...request,
      source: "STAFF",
      actorUserId: "staff-1",
    };
    mocks.list.mockResolvedValue({
      data: [staffRequest],
      page: 1,
      limit: 10,
      total: 1,
    });

    render(<BookingChangeRequestsView />);

    const table = within(
      await screen.findByRole("region", { name: "Booking changes table" }),
    ).getByRole("table");
    expect(await within(table).findByText("Unknown staff")).toBeInTheDocument();
    expect(
      within(table).getByText("Staff", { exact: true }),
    ).toBeInTheDocument();
    expect(mocks.staff).not.toHaveBeenCalled();
  });

  it("falls back when the staff actor record cannot be resolved", async () => {
    const staffRequest = {
      ...request,
      source: "STAFF",
      actorUserId: "staff-1",
    };
    mocks.permissions = [
      "reservations:review_requests",
      "reservations:read",
      "users:read",
    ];
    mocks.list.mockResolvedValue({
      data: [staffRequest],
      page: 1,
      limit: 10,
      total: 1,
    });
    mocks.staff.mockRejectedValueOnce(new Error("Staff account not found"));

    render(<BookingChangeRequestsView />);

    const table = within(
      await screen.findByRole("region", { name: "Booking changes table" }),
    ).getByRole("table");
    expect(await within(table).findByText("Unknown staff")).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "Retry actors" }),
    ).toBeInTheDocument();
  });

  it("applies a status change immediately while keeping advanced apply hidden", async () => {
    mocks.list.mockImplementation((query) =>
      Promise.resolve({
        data: query.status === "APPROVED" ? [] : [request],
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        total: query.status === "APPROVED" ? 0 : 1,
      }),
    );

    render(<BookingChangeRequestsView />);
    expect(await screen.findByText("Cancellation")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Apply filters" }),
    ).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("combobox", { name: "Filter by request status" }),
      { target: { value: "APPROVED" } },
    );

    await waitFor(() =>
      expect(mocks.list).toHaveBeenLastCalledWith({
        status: "APPROVED",
        page: 1,
        limit: 10,
      }),
    );
    expect(
      await screen.findByText("No booking changes found"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Apply filters" }),
    ).not.toBeInTheDocument();
  });

  it("applies hidden advanced filters to the complete booking-change queue", async () => {
    const holdRequest = {
      ...request,
      id: "hold-1",
      kind: "REVISION_HOLD",
      status: "AWAITING_CONTACT",
      source: "STAFF",
      createdAt: "2026-11-10T02:00:00.000Z",
      guestReason: "Contact guest about the schedule",
    };
    mocks.list.mockImplementation((query) => {
      const isBulkRequest = query.limit === 100;
      const data = isBulkRequest
        ? query.page === 2
          ? [holdRequest]
          : [request]
        : [request];
      return Promise.resolve({
        data,
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        total: isBulkRequest ? 101 : 2,
      });
    });

    render(<BookingChangeRequestsView />);
    expect(await screen.findByText("Cancellation")).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Filter by request type" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /More filters/ }));
    fireEvent.change(
      screen.getByRole("combobox", { name: "Filter by request type" }),
      { target: { value: "REVISION_HOLD" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

    await waitFor(() => {
      expect(mocks.list).toHaveBeenCalledWith({
        status: undefined,
        page: 1,
        limit: 100,
      });
      expect(mocks.list).toHaveBeenCalledWith({
        status: undefined,
        page: 2,
        limit: 100,
      });
    });
    const tableRegion = screen.getByRole("region", {
      name: "Booking changes table",
    });
    const table = within(tableRegion).getByRole("table");
    expect(await within(table).findByText("Revision hold")).toBeInTheDocument();
    expect(within(table).queryByText("Cancellation")).not.toBeInTheDocument();
    expect(
      screen.getByText("1 active filter", { selector: "p" }),
    ).toBeInTheDocument();
  });

  it("keeps review available without reservation-read permission and never substitutes an internal ID", async () => {
    mocks.permissions = ["reservations:review_requests"];
    render(<BookingChangeRequestsView />);
    expect(await screen.findByText("Unavailable")).toBeInTheDocument();
    expect(mocks.reservation).not.toHaveBeenCalled();
    expect(screen.queryByText("reservation-1")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View" }));
    expect(await screen.findByRole("dialog")).not.toHaveTextContent(
      "reservation-1",
    );
  });

  it("looks up each reservation once when several requests share a booking", async () => {
    mocks.list.mockResolvedValue({
      data: [request, { ...request, id: "change-2" }],
      page: 1,
      limit: 10,
      total: 2,
    });
    render(<BookingChangeRequestsView />);
    expect(await screen.findAllByText("MUNI-A1B2C3D4E5F60708")).toHaveLength(2);
    expect(mocks.reservation).toHaveBeenCalledTimes(1);
  });

  it("retries failed reference lookups without blocking the request queue", async () => {
    mocks.reservation.mockRejectedValueOnce(new Error("Unavailable"));
    render(<BookingChangeRequestsView />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Retry references" }),
    );
    expect(
      await screen.findByText("MUNI-A1B2C3D4E5F60708"),
    ).toBeInTheDocument();
    expect(mocks.reservation).toHaveBeenCalledTimes(2);
  });

  it("does not query the queue without the review permission", () => {
    mocks.permissions = [];
    render(<BookingChangeRequestsView />);
    expect(
      screen.getByText(/permission to review booking changes/i),
    ).toBeInTheDocument();
    expect(mocks.list).not.toHaveBeenCalled();
  });

  it("allows only fee-waiver reviewers to approve the pre-fee refund with a private reason", async () => {
    mocks.permissions = ["reservations:review_requests", "booking-fees:waive"];
    render(<BookingChangeRequestsView />);

    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Approve request" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Approved with fee waiver" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "Your request was approved." } },
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: /Waive the server-applied fee/ }),
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Private waiver reason" }),
      { target: { value: "Service recovery approved by management" } },
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /I confirm/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));

    await waitFor(() =>
      expect(mocks.approve).toHaveBeenCalledWith("change-1", {
        internalReason: "Approved with fee waiver",
        guestMessage: "Your request was approved.",
        agreedRefundAmount: "1000.00",
        idempotencyKey: expect.any(String),
        waiveFee: true,
        waiverReason: "Service recovery approved by management",
      }),
    );
  });

  it("dismisses an awaiting-contact revision hold with separate reasons", async () => {
    const holdRequest = {
      ...request,
      id: "hold-1",
      kind: "REVISION_HOLD",
      status: "AWAITING_CONTACT",
      source: "STAFF",
      feeQuote: null,
    };
    mocks.list.mockResolvedValue({
      data: [holdRequest],
      page: 1,
      limit: 10,
      total: 1,
    });
    mocks.detail.mockResolvedValue(holdRequest);
    mocks.permissions = ["reservations:review_requests", "reservations:amend"];
    render(<BookingChangeRequestsView />);

    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "Resolve revision hold",
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel hold" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Confirmed the updated arrival details" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "Your booking hold has been resolved." } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );

    await waitFor(() =>
      expect(mocks.dismiss).toHaveBeenCalledWith("reservation-1", "hold-1", {
        internalReason: "Confirmed the updated arrival details",
        guestMessage: "Your booking hold has been resolved.",
      }),
    );
  });

  it("cancels an awaiting-payment amendment and releases it for a new request", async () => {
    const paymentRequest = {
      ...request,
      id: "payment-change-1",
      kind: "AMENDMENT",
      status: "AWAITING_PAYMENT",
      source: "STAFF",
    };
    mocks.list.mockResolvedValue({
      data: [paymentRequest],
      page: 1,
      limit: 10,
      total: 1,
    });
    mocks.detail.mockResolvedValue(paymentRequest);
    render(<BookingChangeRequestsView />);

    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Cancel request" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Guest chose not to continue with the amendment" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "The pending booking change was cancelled." } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );

    await waitFor(() =>
      expect(mocks.reject).toHaveBeenCalledWith("payment-change-1", {
        internalReason: "Guest chose not to continue with the amendment",
        guestMessage: "The pending booking change was cancelled.",
      }),
    );
  });

  it("reloads the request and preserves the server conflict after a stale approval", async () => {
    mocks.approve.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        message: "The settlement changed while this request was open.",
      }),
    );
    const refreshed = { ...request, status: "PENDING", bookingVersion: 5 };
    mocks.detail.mockResolvedValueOnce(refreshed);
    render(<BookingChangeRequestsView />);

    fireEvent.click(await screen.findByRole("button", { name: "View" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Approve request" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Reviewed the updated settlement" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "We are reviewing the updated booking change." } },
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /I confirm/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "The settlement changed while this request was open.",
      ),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The current booking change was reloaded.",
    );
    expect(mocks.detail).toHaveBeenCalledWith("change-1");
    expect(mocks.approve).toHaveBeenCalledOnce();
  });

  it("shows a safe unavailable message when booking changes are disabled", async () => {
    mocks.list.mockRejectedValueOnce(
      new ApiRequestError({ status: 503, message: "Feature disabled" }),
    );
    render(<BookingChangeRequestsView />);

    expect(
      await screen.findByText("Booking changes are temporarily unavailable."),
    ).toBeVisible();
  });

  it("shows a throttling message when the booking-change queue is rate limited", async () => {
    mocks.list.mockRejectedValueOnce(
      new ApiRequestError({ status: 429, message: "Too many requests" }),
    );
    render(<BookingChangeRequestsView />);

    expect(
      await screen.findByText("Too many requests. Please try again later."),
    ).toBeVisible();
  });
});
