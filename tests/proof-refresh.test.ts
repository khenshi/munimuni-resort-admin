import { describe, expect, it } from "vitest";
import { parseBookingPaymentRequest } from "@/lib/booking-payments/booking-payments-api";

const base = {
  reference: "PAYREQ-A",
  status: "PENDING_REVIEW",
  conflict: null,
  inventoryHeld: true,
  quotedTotalAmount: "100.00",
  totalAmount: "100.00",
  amount: "100.00",
  method: "CASH",
  booking: {
    package: {
      id: "p1",
      name: "Package",
      type: "DAY_TOUR",
      pricingMode: "PER_PERSON",
    },
    stay: {
      startDate: "2026-09-19",
      endDate: "2026-09-19",
      guestCount: 1,
      numberOfNights: 0,
    },
    contact: { firstName: "A", lastName: "B", email: "a@b.com", phone: "1" },
    specialRequests: null,
    pricing: {
      chargedEntranceGuestCount: 1,
      packageSubtotal: "0.00",
      entranceSubtotal: "100.00",
      totalAmount: "100.00",
    },
    schedule: {
      checkInTime: "08:00",
      checkOutTime: "17:00",
      timezone: "Asia/Manila",
      scheduledCheckInAt: "2026-09-19T00:00:00.000Z",
      scheduledCheckOutAt: "2026-09-19T09:00:00.000Z",
    },
  },
  submittedAt: "2026-09-19T00:00:00.000Z",
  reviewedAt: null,
  rejectionReason: null,
  bookingReference: null,
};
describe("private proof refresh", () => {
  it("accepts a newly signed URL and expiry without persisting a permanent URL", () => {
    const first = parseBookingPaymentRequest({
      ...base,
      proof: {
        url: "https://signed/one",
        expiresAt: "2026-09-19T00:05:00.000Z",
      },
    });
    const refreshed = parseBookingPaymentRequest({
      ...base,
      proof: {
        url: "https://signed/two",
        expiresAt: "2026-09-19T00:10:00.000Z",
      },
    });
    expect(refreshed.proof.url).not.toBe(first.proof.url);
    expect(refreshed.proof.expiresAt).not.toBe(first.proof.expiresAt);
  });
});
