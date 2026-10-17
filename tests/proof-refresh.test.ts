import { describe, expect, it } from "vitest";
import { parseBookingPaymentRequest } from "@/lib/booking-payments/booking-payments-api";

const base = {
  reference: "PAYREQ-A",
  status: "PENDING_REVIEW",
  rejectionCode: null,
  inventoryHeld: true,
  quotedTotalAmount: "100.00",
  totalAmount: "100.00",
  paymentOption: "FULL",
  downpaymentPercentage: 50,
  requiredInitialAmount: "100.00",
  amount: "100.00",
  booking: {
    package: {
      id: "p1",
      name: "Package",
      type: "DAY_TOUR",
      pricingMode: "PER_PERSON",
      accommodationRequirements: [],
    },
    stay: {
      startDate: "2026-09-19",
      endDate: "2026-09-19",
      guestCount: 1,
      numberOfNights: 0,
    },
    contact: { firstName: "A", lastName: "B", email: "a@b.com", phone: "1" },
    specialRequests: null,
    extras: [],
    pricing: {
      chargedEntranceGuestCount: 1,
      packageSubtotal: "0.00",
      entranceSubtotal: "100.00",
      extrasSubtotal: "0.00",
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

  it("preserves saved booking-extra snapshots and authoritative totals", () => {
    const request = parseBookingPaymentRequest({
      ...base,
      totalAmount: "600.00",
      amount: "600.00",
      booking: {
        ...base.booking,
        extras: [
          {
            id: "extra-1",
            name: "Corkage at submission",
            pricingMode: "PER_QUANTITY",
            unitPrice: "250.00",
            quantity: 2,
            subtotal: "500.00",
            effect: "NONE",
            earlyCheckInTime: null,
          },
        ],
        pricing: {
          ...base.booking.pricing,
          extrasSubtotal: "500.00",
          totalAmount: "600.00",
        },
      },
      proof: {
        url: "https://signed/extras",
        expiresAt: "2026-09-19T00:05:00.000Z",
      },
    });

    expect(request.booking.extras[0]?.name).toBe("Corkage at submission");
    expect(request.booking.pricing.extrasSubtotal).toBe("500.00");
    expect(request.booking.pricing.totalAmount).toBe("600.00");
  });
});
