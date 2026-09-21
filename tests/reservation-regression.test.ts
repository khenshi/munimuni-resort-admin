import { describe, expect, it } from "vitest";
import {
  parseReservation,
  parseStayReadiness,
} from "@/lib/reservations/reservations-api";

function reservation(paymentDeadline: string | null) {
  return {
    id: "r1",
    bookingReference: "MUNI-0123456789ABCDEF",
    status: "CONFIRMED",
    package: {
      id: "p1",
      name: "Stay",
      type: "OVERNIGHT",
      pricingMode: "FIXED",
      basePrice: "1000.00",
      entrancePricePerGuest: null,
      includedGuests: 2,
      inclusions: [],
      accommodationRequirements: [],
    },
    stay: {
      startDate: "2026-09-19",
      endDate: "2026-09-20",
      guestCount: 2,
      numberOfNights: 1,
    },
    schedule: {
      checkInTime: "14:00",
      checkOutTime: "12:00",
      timezone: "Asia/Manila",
      scheduledCheckInAt: "2026-09-19T06:00:00.000Z",
      scheduledCheckOutAt: "2026-09-20T04:00:00.000Z",
    },
    lifecycle: {
      checkedInAt: null,
      checkedOutAt: null,
      checkedInByUserId: null,
      checkedOutByUserId: null,
    },
    contact: { firstName: "A", lastName: "B", email: "a@b.com", phone: "1" },
    specialRequests: null,
    extras: [],
    occupantRegistration: {
      expectedCount: 2,
      registeredCount: 2,
      complete: true,
    },
    pricing: {
      chargedEntranceGuestCount: 0,
      packageSubtotal: "1000.00",
      entranceSubtotal: "0.00",
      extrasSubtotal: "0.00",
      totalAmount: "1000.00",
    },
    paymentSummary: {
      paidAmount: "1000.00",
      refundedAmount: "0.00",
      netPaidAmount: "1000.00",
      balanceDue: "0.00",
      state: "PAID",
    },
    deposit: {
      percentage: 100,
      requiredAmount: "1000.00",
      paymentDeadline,
      satisfied: true,
    },
    internalNotes: null,
    unitAssignments: [],
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
  };
}
describe("reservation compatibility", () => {
  it("keeps historical deadline snapshots readable and unchanged", () => {
    const deadline = "2026-09-10T00:00:00.000Z";
    expect(
      parseReservation(reservation(deadline)).deposit.paymentDeadline,
    ).toBe(deadline);
  });
  it("accepts new fully paid bookings without a payment deadline", () =>
    expect(
      parseReservation(reservation(null)).deposit.paymentDeadline,
    ).toBeNull());
  it("preserves immutable saved extra snapshots and their subtotal", () => {
    const base = reservation(null);
    const value = {
      ...base,
      extras: [
        {
          id: "extra-1",
          name: "Early Check-in at approval",
          pricingMode: "FLAT",
          unitPrice: "500.00",
          quantity: 1,
          subtotal: "500.00",
          effect: "EARLY_CHECK_IN",
          earlyCheckInTime: "10:00",
        },
      ],
      pricing: {
        ...base.pricing,
        extrasSubtotal: "500.00",
        totalAmount: "1500.00",
      },
    };

    const parsed = parseReservation(value);
    expect(parsed.extras[0]?.name).toBe("Early Check-in at approval");
    expect(parsed.pricing.extrasSubtotal).toBe("500.00");
  });
  it("preserves Manila clocks and backend exact-minute overdue state", () => {
    const parsed = parseStayReadiness({
      reservationId: "r1",
      status: "CHECKED_IN",
      evaluatedAt: "2026-09-20T04:00:00.000Z",
      schedule: reservation(null).schedule,
      overdue: true,
      occupantRegistration: {
        expectedCount: 2,
        registeredCount: 2,
        complete: true,
      },
      paymentSummary: reservation(null).paymentSummary,
      checkIn: { eligible: false, blockers: ["WRONG_STATUS"] },
      checkOut: { eligible: true, blockers: [] },
    });
    expect(parsed.schedule.timezone).toBe("Asia/Manila");
    expect(parsed.schedule.scheduledCheckOutAt).toBe(
      "2026-09-20T04:00:00.000Z",
    );
    expect(parsed.overdue).toBe(true);
  });
});
