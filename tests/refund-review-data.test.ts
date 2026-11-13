import { beforeEach, expect, it, vi } from "vitest";
import {
  countOutstandingRefunds,
  loadRefundReview,
  refundReviewStatus,
} from "@/lib/payments/refund-review";
const mocks = vi.hoisted(() => ({ list: vi.fn(), reservation: vi.fn() }));
vi.mock("@/lib/booking-changes/booking-changes-api", () => ({
  listBookingChangeRequests: mocks.list,
}));
vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: mocks.reservation,
}));
const settlement = {
  id: "settlement-1",
  agreedAmount: "900.00",
  refundedAmount: "300.00",
  remainingAmount: "600.00",
  retainedFee: "100.00",
  configuredFee: null,
  appliedFee: null,
  waivedFee: null,
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.reservation.mockResolvedValue({
    bookingReference: "MUNI-1",
    contact: { firstName: "Guest", lastName: "One" },
    status: "CONFIRMED",
  });
});
it("uses recorded settlement amounts across all pages and deduplicates reservation reads", async () => {
  mocks.list
    .mockResolvedValueOnce({
      data: [
        {
          reservationId: "reservation-1",
          settlement,
          internalReason: "Approved cancellation",
        },
      ],
      total: 2,
      limit: 1,
    })
    .mockResolvedValueOnce({
      data: [
        {
          reservationId: "reservation-1",
          settlement: {
            ...settlement,
            id: "settlement-2",
            agreedAmount: "100.00",
            refundedAmount: "100.00",
            remainingAmount: "0.00",
          },
        },
      ],
      total: 2,
      limit: 1,
    });
  const rows = await loadRefundReview(true);
  expect(mocks.list).toHaveBeenNthCalledWith(2, {
    status: "APPROVED",
    page: 2,
    limit: 100,
  });
  expect(mocks.reservation).toHaveBeenCalledTimes(1);
  expect(rows[0]).toMatchObject({
    guestName: "Guest One",
    bookingReference: "MUNI-1",
    agreedAmount: "900.00",
    refundedAmount: "300.00",
    remainingAmount: "600.00",
    reason: "Approved cancellation",
  });
  expect(refundReviewStatus(rows[0])).toBe("Partially Refunded");
  expect(refundReviewStatus(rows[1])).toBe("Fully Refunded");
});
it("keeps unavailable guest details explicit and never replaces financial amounts", async () => {
  mocks.list.mockResolvedValue({
    data: [{ reservationId: "reservation-1", settlement }],
    total: 1,
    limit: 100,
  });
  mocks.reservation.mockRejectedValue(new Error("Unavailable"));
  expect((await loadRefundReview(true))[0]).toMatchObject({
    detailsUnavailable: true,
    guestName: null,
    bookingReference: null,
    remainingAmount: "600.00",
  });
  mocks.reservation.mockClear();
  await loadRefundReview(false);
  expect(mocks.reservation).not.toHaveBeenCalled();
});
it("counts outstanding settlements without enriching reservation details", async () => {
  mocks.list.mockResolvedValue({
    data: [
      { reservationId: "reservation-1", settlement },
      {
        reservationId: "reservation-2",
        settlement: {
          ...settlement,
          id: "settlement-2",
          agreedAmount: "100.00",
          refundedAmount: "100.00",
          remainingAmount: "0.00",
        },
      },
    ],
    total: 2,
    limit: 100,
  });
  expect(await countOutstandingRefunds()).toBe(1);
  expect(mocks.reservation).not.toHaveBeenCalled();
});
it("does not silently present an incomplete queue as complete", async () => {
  mocks.list.mockResolvedValue({ data: [], total: 200, limit: 100 });
  await expect(loadRefundReview(false)).rejects.toThrow("fully loaded");
});
it("marks inconsistent records for review instead of repairing balances", () => {
  expect(
    refundReviewStatus({
      ...settlement,
      refundedAmount: "0.00",
      remainingAmount: "900.00",
    }),
  ).toBe("Pending");
  expect(refundReviewStatus({ ...settlement, remainingAmount: "700.00" })).toBe(
    "Needs Review",
  );
});
