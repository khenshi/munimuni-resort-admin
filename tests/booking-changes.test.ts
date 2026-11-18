import { afterEach, describe, expect, it, vi } from "vitest";
import {
  approveBookingChangeRequest,
  amendReservation,
  cancelReservation,
  dismissRevisionHold,
  getBookingChangeRequest,
  listReservationRevisions,
  listBookingChangeRequests,
  parseBookingChange,
  parseBookingChangePreview,
  parseBookingRevisionList,
  placeRevisionHold,
  previewBookingChange,
  recordBookingChangePayment,
  rejectBookingChangeRequest,
} from "@/lib/booking-changes/booking-changes-api";

afterEach(() => vi.unstubAllGlobals());

const change = {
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

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("booking change API", () => {
  it("validates request records and list pagination", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ data: [change], page: 2, limit: 10, total: 1 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      listBookingChangeRequests({
        status: "PENDING",
        page: 2,
        limit: 10,
      }),
    ).resolves.toMatchObject({
      data: [{ id: "change-1", feeQuote: { netRefund: "800.00" } }],
      page: 2,
      limit: 10,
      total: 1,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/booking-change-requests?page=2&limit=10&status=PENDING",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(() =>
      parseBookingChange({ ...change, status: "UNKNOWN" }),
    ).toThrow();
  });

  it("uses the staff detail and decision routes with structured bodies", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(change))
      .mockResolvedValueOnce(jsonResponse({ ...change, status: "APPROVED" }))
      .mockResolvedValueOnce(jsonResponse({ ...change, status: "REJECTED" }))
      .mockResolvedValueOnce(jsonResponse({ ...change, status: "APPROVED" }));
    vi.stubGlobal("fetch", fetchMock);

    await getBookingChangeRequest("change/1");
    await approveBookingChangeRequest("change/1", {
      internalReason: "Approved after review",
      guestMessage: "Your request was approved.",
      agreedRefundAmount: "800.00",
      waiveFee: false,
      idempotencyKey: "idempotency-1",
    });
    await rejectBookingChangeRequest("change/1", {
      internalReason: "Insufficient information",
      guestMessage: "Please submit a new request with more detail.",
    });
    await recordBookingChangePayment("change/1", {
      amount: "300.00",
      method: "CASH",
      note: "Received at front desk",
      receivedAt: "2026-10-14T02:00:00.000Z",
      idempotencyKey: "idempotency-payment-1",
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/backend/booking-change-requests/change%2F1",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/backend/booking-change-requests/change%2F1/approve",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          internalReason: "Approved after review",
          guestMessage: "Your request was approved.",
          agreedRefundAmount: "800.00",
          waiveFee: false,
          idempotencyKey: "idempotency-1",
        }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/backend/booking-change-requests/change%2F1/reject",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          internalReason: "Insufficient information",
          guestMessage: "Please submit a new request with more detail.",
        }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/backend/booking-change-requests/change%2F1/payment",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          amount: "300.00",
          method: "CASH",
          note: "Received at front desk",
          receivedAt: "2026-10-14T02:00:00.000Z",
          idempotencyKey: "idempotency-payment-1",
        }),
      }),
    );
  });

  it("uses preview, direct change, hold, dismissal and revision routes", async () => {
    const preview = {
      previewToken: "a".repeat(64),
      expiresAt: "2026-10-14T02:05:00.000Z",
      bookingVersion: 4,
      kind: "CANCELLATION",
      proposal: null,
      feeQuote: change.feeQuote,
      maximumRefund: "800.00",
      balanceDue: "0.00",
      paymentOption: "FULL",
      depositPercentage: null,
      requiredPayment: "0.00",
      paymentShortfall: "0.00",
      fullPaymentAmount: "0.00",
      acceptedPaymentAmounts: ["0.00"],
      refundTimingOptions: ["NOW", "CHECK_IN_DAY"],
      refundTiming: null,
      submissionEligibility: {
        canSubmit: true,
        reason: "OPEN",
        cutoffAt: "2026-10-18T02:00:00.000Z",
        serverNow: "2026-10-14T02:00:00.000Z",
      },
    };
    const revision = {
      id: "revision-1",
      reservationId: "reservation-1",
      version: 4,
      source: "STAFF",
      actorUserId: "staff-1",
      reason: "Manual correction",
      changeId: null,
      before: { status: "PENDING" },
      after: { status: "CONFIRMED" },
      createdAt: "2026-10-14T02:00:00.000Z",
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(preview))
      .mockResolvedValueOnce(jsonResponse(change))
      .mockResolvedValueOnce(jsonResponse(change))
      .mockResolvedValueOnce(jsonResponse(change))
      .mockResolvedValueOnce(jsonResponse(change))
      .mockResolvedValueOnce(jsonResponse({ data: [revision] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      previewBookingChange("reservation/1", { kind: "CANCELLATION" }),
    ).resolves.toMatchObject({ previewToken: "a".repeat(64) });
    await amendReservation("reservation/1", {
      previewToken: "a".repeat(64),
      internalReason: "Move dates",
      guestMessage: "Your dates were updated.",
      agreedRefundAmount: "0.00",
      idempotencyKey: "idempotency-1",
    });
    await cancelReservation("reservation/1", {
      previewToken: "a".repeat(64),
      internalReason: "Approved cancellation",
      guestMessage: "Your cancellation was approved.",
      agreedRefundAmount: "800.00",
      idempotencyKey: "idempotency-2",
    });
    await placeRevisionHold("reservation/1", {
      internalReason: "Awaiting guest confirmation",
      guestMessage: "Please confirm your revised dates.",
      idempotencyKey: "idempotency-3",
    });
    await dismissRevisionHold("reservation/1", "change/1", {
      internalReason: "Guest confirmed",
      guestMessage: "The revision hold was dismissed.",
    });
    await expect(listReservationRevisions("reservation/1")).resolves.toEqual({
      data: [revision],
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/backend/reservations/reservation%2F1/change-preview",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ kind: "CANCELLATION" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/backend/reservations/reservation%2F1/revision-hold",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      6,
      "/api/backend/reservations/reservation%2F1/revisions",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(() =>
      parseBookingChangePreview({ ...preview, feeQuote: null }),
    ).toThrow();
    expect(() =>
      parseBookingRevisionList({ data: [{ ...revision, before: undefined }] }),
    ).toThrow();
  });
});
