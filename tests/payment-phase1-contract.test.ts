import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  approveStaffBookingPaymentRequest,
  getStaffBookingPaymentRequest,
  lookupBookingPaymentRequest,
  parseBookingPaymentRequest,
  replaceStaffBookingPaymentRequestAssignments,
  submitBookingPaymentRequest,
} from "@/lib/booking-payments/booking-payments-api";
import {
  getSavedBookingPaymentLookup,
  saveBookingPaymentLookup,
} from "@/lib/booking-payments/saved-lookup";
import {
  approvePaymentSubmission,
  getPaymentSubmission,
  listPaymentSubmissions,
} from "@/lib/payments/payment-submissions-api";
import {
  getPaymentHistory,
  getRefundEvidence,
  recordRefund,
  voidPayment,
  voidRefund,
} from "@/lib/payments/payment-ledger-api";
import { listActivePaymentAccounts } from "@/lib/payment-accounts/payment-accounts-api";
import {
  accountFixture,
  balanceSubmissionFixture,
  bookingRequestFixture,
} from "./payment-phase1-fixtures";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));
beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("Phase 1 payment contracts", () => {
  it("loads pending receipts using the existing status and pagination contract", async () => {
    mocks.apiRequest.mockResolvedValue({
      data: [balanceSubmissionFixture],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    const reservationId = balanceSubmissionFixture.reservation.id;
    const result = await listPaymentSubmissions({
      status: "PENDING",
      limit: 100,
    });
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/payment-submissions?page=1&limit=100&status=PENDING",
    );
    expect(result.data[0].reservation.id).toBe(reservationId);
  });
  it("rejects the removed booking-request method field", () => {
    expect(
      parseBookingPaymentRequest({
        ...bookingRequestFixture,
        booking: {
          ...bookingRequestFixture.booking,
          contact: { ...bookingRequestFixture.booking.contact, email: null },
        },
      }),
    ).toMatchObject({ booking: { contact: { email: null } } });
    expect(() =>
      parseBookingPaymentRequest({
        ...bookingRequestFixture,
        method: "CASH",
      }),
    ).toThrow();
  });

  it("accepts null balance-proof method, email and deadline and legacy null receiving accounts", async () => {
    mocks.apiRequest.mockResolvedValue({
      ...balanceSubmissionFixture,
      method: null,
      receivingAccountId: null,
      receivingAccountSnapshot: null,
      reservation: {
        ...balanceSubmissionFixture.reservation,
        contactEmail: null,
      },
    });
    const result = await getPaymentSubmission("balance");
    expect(result.method).toBeNull();
    expect(result.reservation.contactEmail).toBeNull();
    mocks.apiRequest.mockResolvedValue({
      ...bookingRequestFixture,
      receivingAccountId: null,
      receivingAccountSnapshot: null,
    });
    expect((await getStaffBookingPaymentRequest("booking")).reference).toBe(
      bookingRequestFixture.reference,
    );
    mocks.apiRequest.mockResolvedValue({
      ...bookingRequestFixture,
      receivingAccountId: undefined,
      receivingAccountSnapshot: undefined,
    });
    const normalizedBooking = await getStaffBookingPaymentRequest(
      "legacy-booking-omitted",
    );
    expect(normalizedBooking.receivingAccountId).toBeNull();
    expect(normalizedBooking.receivingAccountSnapshot).toBeNull();
    mocks.apiRequest.mockResolvedValue({
      ...balanceSubmissionFixture,
      receivingAccountId: undefined,
      receivingAccountSnapshot: undefined,
    });
    const normalized = await getPaymentSubmission("legacy-omitted");
    expect(normalized.receivingAccountId).toBeNull();
    expect(normalized.receivingAccountSnapshot).toBeNull();
  });

  it.each([
    { receivingAccountId: 123 },
    { receivingAccountId: "invalid" },
    { receivingAccountSnapshot: { ...accountFixture, accountNumber: 123 } },
    { receivingAccountSnapshot: { ...accountFixture, method: "CASH" } },
    { receivingAccountSnapshot: { ...accountFixture, institution: "" } },
    { receivingAccountSnapshot: {} },
  ])(
    "rejects malformed receiving details in both queues: %j",
    async (change) => {
      mocks.apiRequest.mockResolvedValue({
        ...bookingRequestFixture,
        ...change,
      });
      await expect(
        getStaffBookingPaymentRequest("booking"),
      ).rejects.toMatchObject({ status: 502 });
      mocks.apiRequest.mockResolvedValue({
        ...balanceSubmissionFixture,
        ...change,
      });
      await expect(getPaymentSubmission("balance")).rejects.toMatchObject({
        status: 502,
      });
    },
  );

  it("sends the selected account in both approval JSON bodies", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce(bookingRequestFixture)
      .mockResolvedValueOnce(balanceSubmissionFixture);
    await approveStaffBookingPaymentRequest("booking/id", accountFixture.id);
    await approvePaymentSubmission("balance/id", accountFixture.id);
    expect(mocks.apiRequest.mock.calls).toEqual([
      [
        "/booking-payment-requests/booking%2Fid/approve",
        {
          method: "POST",
          body: JSON.stringify({ paymentAccountId: accountFixture.id }),
        },
      ],
      [
        "/payment-submissions/balance%2Fid/approve",
        {
          method: "POST",
          body: JSON.stringify({ paymentAccountId: accountFixture.id }),
        },
      ],
    ]);
  });

  it("sends complete held-unit replacements to the booking request route", async () => {
    mocks.apiRequest.mockResolvedValue(bookingRequestFixture);
    const assignments = [
      {
        accommodationTypeId: "0cbf350d-edcf-49d0-b596-6e42a45be829",
        unitIds: ["f20da8e0-24b0-4379-a13f-fdb3ac7fe607"],
      },
    ];
    await replaceStaffBookingPaymentRequestAssignments(
      "booking/id",
      assignments,
    );
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/booking-payment-requests/booking%2Fid/assignments",
      { method: "PUT", body: JSON.stringify({ assignments }) },
    );
  });

  const input = {
    holdReference: "HOLD-0123456789ABCDEF",
    amount: "1200.00",
    externalReference: "  TRANSFER-1  ",
    idempotencyKey: "retry-key",
    file: new File(["proof"], "proof.png", { type: "image/png" }),
  };

  it("allows only hold-bound contract fields in public intake", async () => {
    mocks.apiRequest.mockResolvedValue(bookingRequestFixture);
    const legacyInput = {
      ...input,
      packageId: "package",
      startDate: "2026-10-14",
      guestCount: 1,
      firstName: "A",
      lastName: "B",
      email: "guest@example.com",
      phone: "123456789",
      quotedTotalAmount: "1200.00",
      selectedExtras: [{ extraId: "extra-1", quantity: 2 }],
      paymentOption: "DOWNPAYMENT",
      method: "CASH",
      paymentMethod: "CASH",
      paymentAccountId: accountFixture.id,
    };
    const submitted = await submitBookingPaymentRequest(legacyInput);
    expect(submitted).not.toHaveProperty("proof");
    const form = mocks.apiRequest.mock.calls[0][1].body as FormData;
    for (const name of [
      "method",
      "paymentMethod",
      "paymentAccountId",
      "packageId",
      "startDate",
      "guestCount",
      "firstName",
      "lastName",
      "email",
      "phone",
      "quotedTotalAmount",
      "selectedExtras",
      "paymentOption",
    ])
      expect(form.has(name)).toBe(false);
    expect(form.get("holdReference")).toBe(input.holdReference);
    expect(form.get("amount")).toBe(input.amount);
    expect(form.get("externalReference")).toBe("TRANSFER-1");
    expect(form.get("idempotencyKey")).toBe(input.idempotencyKey);
    expect(form.get("file")).toBe(input.file);
  });

  it.each(["", "  ", "x".repeat(151)])(
    "blocks invalid public payment references before network intake",
    async (externalReference) => {
      await expect(
        submitBookingPaymentRequest({ ...input, externalReference }),
      ).rejects.toMatchObject({ status: 400 });
      expect(mocks.apiRequest).not.toHaveBeenCalled();
    },
  );

  it("sends reference-only lookup and saves no contact email, including legacy saved context", async () => {
    let saved = JSON.stringify({
      reference: "PAYREQ-OLD",
      email: "old@example.com",
    });
    vi.stubGlobal("sessionStorage", {
      getItem: () => saved,
      setItem: (_key: string, value: string) => {
        saved = value;
      },
    });
    expect(getSavedBookingPaymentLookup()).toEqual({ reference: "PAYREQ-OLD" });
    const lookup = { reference: " payreq-new ", email: "old@example.com" };
    mocks.apiRequest.mockResolvedValue(bookingRequestFixture);
    const result = await lookupBookingPaymentRequest(lookup);
    expect(result).not.toHaveProperty("proof");
    expect(JSON.parse(mocks.apiRequest.mock.calls[0][1].body)).toEqual({
      reference: "PAYREQ-NEW",
    });
    saveBookingPaymentLookup(lookup);
    expect(JSON.parse(saved)).toEqual({ reference: " payreq-new " });
  });

  it("reads active choices without caching or staff authentication and preserves leading zeroes", async () => {
    const account = { ...accountFixture, accountNumber: "0012345" };
    mocks.apiRequest.mockResolvedValue({ data: [account] });
    expect(await listActivePaymentAccounts()).toEqual([account]);
    expect(mocks.apiRequest).toHaveBeenCalledWith("/public/payment-accounts", {
      authenticated: false,
      retryOnUnauthorized: false,
      cache: "no-store",
    });
    mocks.apiRequest.mockResolvedValue({ data: [] });
    expect(await listActivePaymentAccounts()).toEqual([]);
    mocks.apiRequest.mockResolvedValue({
      data: [{ ...account, accountNumber: 12345 }],
    });
    await expect(listActivePaymentAccounts()).rejects.toMatchObject({
      status: 502,
    });
  });

  it.each([{ bookingChangeId: 123 }, { purpose: "UNKNOWN" }])(
    "rejects malformed booking-change payment linkage: %j",
    async (change) => {
      mocks.apiRequest.mockResolvedValue({
        ...balanceSubmissionFixture,
        ...change,
      });
      await expect(
        getPaymentSubmission("linked-payment"),
      ).rejects.toMatchObject({ status: 502 });
    },
  );

  it("validates immutable receiving snapshots in payment history while retaining voided legacy rows", async () => {
    const payment = {
      id: "payment",
      reference: "PAY-1",
      amount: "1200.00",
      method: "E_WALLET",
      externalReference: null,
      note: null,
      receivedAt: "2026-10-14T00:00:00Z",
      recordedBy: {
        id: "staff",
        firstName: "A",
        lastName: "B",
        email: "staff@example.com",
      },
      refunds: [],
      createdAt: "2026-10-14T00:00:00Z",
      voidedAt: null,
      voidReason: null,
      voidedBy: null,
      receivingAccountId: accountFixture.id,
      receivingAccountSnapshot: {
        ...bookingRequestFixture.receivingAccountSnapshot,
        accountNumber: "0012345",
      },
    };
    const ledger = {
      reservation: {
        id: "reservation",
        bookingReference: "MUNI-1",
        totalAmount: "1200.00",
      },
      paymentSummary: {
        paidAmount: "1200.00",
        refundedAmount: "0.00",
        netPaidAmount: "1200.00",
        balanceDue: "0.00",
        state: "PAID",
      },
      payments: [
        payment,
        {
          ...payment,
          id: "old",
          method: "CASH",
          voidedAt: "2026-10-14T01:00:00Z",
          receivingAccountId: null,
          receivingAccountSnapshot: null,
        },
      ],
    };
    mocks.apiRequest.mockResolvedValue(ledger);
    const result = await getPaymentHistory("reservation");
    expect(result.payments[0].receivingAccountSnapshot?.accountNumber).toBe(
      "0012345",
    );
    expect(result.payments[1].method).toBe("CASH");
    expect(result.payments[1].voidedAt).not.toBeNull();
    expect(mocks.apiRequest).toHaveBeenCalledTimes(1);
    mocks.apiRequest.mockResolvedValue({
      ...ledger,
      payments: [
        { ...payment, receivingAccountId: undefined },
        {
          ...payment,
          id: "legacy-snapshot",
          receivingAccountId: null,
          receivingAccountSnapshot: undefined,
        },
      ],
    });
    const normalizedLedger = await getPaymentHistory("legacy");
    expect(normalizedLedger.payments[0].receivingAccountId).toBeNull();
    expect(normalizedLedger.payments[1].receivingAccountSnapshot).toBeNull();
    mocks.apiRequest.mockResolvedValue({
      ...ledger,
      payments: [
        {
          ...payment,
          receivingAccountSnapshot: {
            ...payment.receivingAccountSnapshot,
            accountNumber: 12345,
          },
        },
      ],
    });
    await expect(getPaymentHistory("reservation")).rejects.toMatchObject({
      status: 502,
    });
  });

  it("normalizes settlement obligations and linked refund metadata", async () => {
    const payment = {
      id: "payment",
      reference: "PAY-1",
      amount: "1200.00",
      method: "E_WALLET",
      externalReference: null,
      note: null,
      receivedAt: "2026-10-14T00:00:00Z",
      recordedBy: {
        id: "staff",
        firstName: "A",
        lastName: "B",
        email: "staff@example.com",
      },
      refunds: [
        {
          id: "refund",
          reference: "REF-1",
          amount: "300.00",
          method: "CASH",
          externalReference: null,
          reason: "Settlement payout",
          refundedAt: "2026-10-14T01:00:00Z",
          recordedBy: {
            id: "staff",
            firstName: "A",
            lastName: "B",
            email: "staff@example.com",
          },
          createdAt: "2026-10-14T01:00:00Z",
          voidedAt: null,
          voidReason: null,
          voidedBy: null,
          settlementId: "settlement",
          hasEvidence: true,
        },
      ],
      createdAt: "2026-10-14T00:00:00Z",
      voidedAt: null,
      voidReason: null,
      voidedBy: null,
      receivingAccountId: accountFixture.id,
      receivingAccountSnapshot: bookingRequestFixture.receivingAccountSnapshot,
    };
    mocks.apiRequest.mockResolvedValue({
      reservation: {
        id: "reservation",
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
          id: "settlement",
          changeId: "change",
          agreedAmount: "500.00",
          retainedFee: "100.00",
          refundedAmount: "300.00",
          remainingAmount: "200.00",
        },
      ],
      financialAdjustmentsTotal: "-50.00",
      payments: [payment],
    });

    const result = await getPaymentHistory("reservation");
    expect(result.refundSettlements[0].remainingAmount).toBe("200.00");
    expect(result.financialAdjustmentsTotal).toBe("-50.00");
    expect(result.payments[0].refunds[0].settlementId).toBe("settlement");
    expect(result.payments[0].refunds[0].hasEvidence).toBe(true);
  });

  it("keeps JSON refunds compatible and serializes evidence refunds as multipart", async () => {
    mocks.apiRequest.mockResolvedValueOnce({});
    await recordRefund("payment/id", {
      amount: "100.00",
      method: "CASH",
      reason: "Payout",
      refundedAt: "2026-10-14T01:00:00.000Z",
      settlementId: "settlement",
      idempotencyKey: "retry-key",
    });
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      "/payments/payment%2Fid/refunds",
      {
        method: "POST",
        body: JSON.stringify({
          amount: "100.00",
          method: "CASH",
          reason: "Payout",
          refundedAt: "2026-10-14T01:00:00.000Z",
          settlementId: "settlement",
          idempotencyKey: "retry-key",
        }),
      },
    );
    const file = new File(["receipt"], "receipt.png", { type: "image/png" });
    mocks.apiRequest.mockResolvedValueOnce({});
    await recordRefund("payment", {
      amount: "100.00",
      method: "BANK_TRANSFER",
      externalReference: "TRANSFER-1",
      reason: "Payout",
      refundedAt: "2026-10-14T01:00:00.000Z",
      idempotencyKey: "retry-key-2",
      file,
    });
    const body = mocks.apiRequest.mock.calls[1][1].body as FormData;
    expect(body.get("settlementId")).toBeNull();
    expect(body.get("externalReference")).toBe("TRANSFER-1");
    expect(body.get("file")).toBe(file);
    mocks.apiRequest.mockResolvedValueOnce({
      url: "https://example.com/private-refund-proof",
      expiresAt: "2026-10-14T01:05:00.000Z",
    });
    await expect(getRefundEvidence("refund/id")).resolves.toEqual({
      url: "https://example.com/private-refund-proof",
      expiresAt: "2026-10-14T01:05:00.000Z",
    });
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      "/payment-refunds/refund%2Fid/evidence",
    );
  });

  it("serializes payment and refund correction requests with encoded IDs", async () => {
    mocks.apiRequest.mockResolvedValue(undefined);

    await voidPayment("payment/id", "Incorrect payment record");
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      1,
      "/payments/payment%2Fid/void",
      {
        method: "POST",
        body: JSON.stringify({ reason: "Incorrect payment record" }),
      },
    );

    await voidRefund("refund/id", "Incorrect payout record");
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/payment-refunds/refund%2Fid/void",
      {
        method: "POST",
        body: JSON.stringify({ reason: "Incorrect payout record" }),
      },
    );
  });
});
