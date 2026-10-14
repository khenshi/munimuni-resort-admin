import { afterEach, describe, expect, it, vi } from "vitest";
import {
  approveBookingChangeRequest,
  getBookingChangeRequest,
  listBookingChangeRequests,
  parseBookingChange,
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
  proposal: null,
  feeQuote: {
    version: 1,
    configuredFee: "200.00",
    appliedFee: "200.00",
    refundableBeforeFee: "1000.00",
    revisedCharges: "0.00",
    revisedPayable: "0.00",
    netRefund: "800.00",
    balanceDue: "0.00",
    availablePayments: "1000.00",
  },
  guestReason: "Change of plans",
  guestMessage: null,
  createdAt: "2026-10-14T02:00:00.000Z",
  decidedAt: null,
  settlement: null,
  internalReason: null,
  actorUserId: null,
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
      .mockResolvedValueOnce(jsonResponse({ ...change, status: "REJECTED" }));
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
  });
});
