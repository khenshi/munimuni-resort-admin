import { afterEach, describe, expect, it, vi } from "vitest";
import { createWalkInBooking } from "@/lib/reservations/create-booking";
import {
  getWalkInPaymentEvidence,
  parseWalkInPaymentEvidence,
} from "@/lib/reservations/reservations-api";

afterEach(() => vi.unstubAllGlobals());
import {
  parseReservation,
  parseStayReadiness,
} from "@/lib/reservations/reservations-api";

function reservation() {
  return {
    id: "r1",
    bookingReference: "MUNI-0123456789ABCDEF",
    bookingVersion: 4,
    changeStatus: "PENDING_REVIEW",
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
      satisfied: true,
    },
    internalNotes: null,
    unitAssignments: [],
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
  };
}
describe("reservation compatibility", () => {
  it("accepts a walk-in contact without email and retains its booking type", () => {
    const value = reservation();
    expect(
      parseReservation({
        ...value,
        bookingType: "WALK_IN",
        contact: { ...value.contact, email: null },
      }),
    ).toMatchObject({ bookingType: "WALK_IN", contact: { email: null } });
    expect(() =>
      parseReservation({ ...value, bookingType: "UNKNOWN" }),
    ).toThrow();
  });
  it("validates and preserves booking version and change status", () => {
    const parsed = parseReservation(reservation());
    expect(parsed.bookingVersion).toBe(4);
    expect(parsed.changeStatus).toBe("PENDING_REVIEW");
    expect(() =>
      parseReservation({ ...reservation(), bookingVersion: -1 }),
    ).toThrow();
    expect(() =>
      parseReservation({ ...reservation(), changeStatus: "UNKNOWN" }),
    ).toThrow();
  });
  it("normalizes responses from before booking-change metadata existed", () => {
    const value = reservation();
    delete (value as Record<string, unknown>).bookingVersion;
    delete (value as Record<string, unknown>).changeStatus;
    const parsed = parseReservation(value);
    expect(parsed.bookingVersion).toBe(0);
    expect(parsed.changeStatus).toBe("NONE");
  });
  it("sends authenticated multipart walk-ins without cash screenshots, empty email, or payment-option fields", async () => {
    const response = { ...reservation(), bookingType: "WALK_IN" };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(response), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await createWalkInBooking({
      packageId: "p1",
      startDate: "2026-10-09",
      guestCount: 2,
      selectedExtras: [{ extraId: "extra-1", quantity: 2 }],
      firstName: "Ana",
      lastName: "Guest",
      email: "",
      phone: "+639171234567",
      quotedTotalAmount: "1000.00",
      amount: "1000.00",
      method: "CASH",
      idempotencyKey: "test-key",
      voucherCode: "STAY10",
    });
    expect(result.bookingType).toBe("WALK_IN");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/reservations/walk-ins",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const form = request.body as FormData;
    expect(form.get("amount")).toBe("1000.00");
    expect(form.get("voucherCode")).toBe("STAY10");
    expect(form.get("selectedExtras")).toBe(
      JSON.stringify([{ extraId: "extra-1", quantity: 2 }]),
    );
    expect(form.get("idempotencyKey")).toBe("test-key");
    expect(form.has("email")).toBe(false);
    expect(form.has("endDate")).toBe(false);
    expect(form.has("file")).toBe(false);
    expect(form.has("paymentOption")).toBe(false);
    expect(new Headers(request.headers).has("content-type")).toBe(false);
  });
  it("sends optional non-cash evidence and its required reference", async () => {
    const response = { ...reservation(), bookingType: "WALK_IN" };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(response), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const file = new File(["proof"], "transfer.png", { type: "image/png" });
    await createWalkInBooking({
      packageId: "p1",
      startDate: "2026-09-19",
      guestCount: 2,
      firstName: "Ana",
      lastName: "Guest",
      phone: "+639171234567",
      email: "guest@example.com",
      quotedTotalAmount: "1000.00",
      amount: "1000.00",
      method: "BANK_TRANSFER",
      externalReference: " TRANSFER-1 ",
      idempotencyKey: "test-key",
      voucherCode: "STAY10",
      file,
    });
    const request = fetchMock.mock.calls[0][1] as RequestInit;
    const form = request.body as FormData;
    expect(form.get("method")).toBe("BANK_TRANSFER");
    expect(form.get("externalReference")).toBe("TRANSFER-1");
    expect(form.get("email")).toBe("guest@example.com");
    expect(form.get("file")).toBe(file);
  });
  it("loads optional walk-in evidence through the signed endpoint and validates refresh responses", async () => {
    const first = {
      evidence: {
        url: "https://signed/one",
        expiresAt: "2026-09-19T00:05:00.000Z",
      },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(first), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ evidence: null }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    expect(await getWalkInPaymentEvidence("walk/in")).toEqual(first);
    expect(await getWalkInPaymentEvidence("walk/in")).toEqual({
      evidence: null,
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/backend/reservations/walk-ins/walk%2Fin/payment-evidence",
      expect.objectContaining({ credentials: "include" }),
    );
    expect(() => parseWalkInPaymentEvidence({ evidence: {} })).toThrow();
  });
  it("preserves immutable saved extra snapshots and their subtotal", () => {
    const base = reservation();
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
      schedule: reservation().schedule,
      overdue: true,
      occupantRegistration: {
        expectedCount: 2,
        registeredCount: 2,
        complete: true,
      },
      paymentSummary: reservation().paymentSummary,
      checkIn: {
        eligible: false,
        blockers: ["WRONG_STATUS"],
        warnings: [],
        rooms: [],
      },
      checkOut: { eligible: true, blockers: [], rooms: [] },
    });
    expect(parsed.schedule.timezone).toBe("Asia/Manila");
    expect(parsed.schedule.scheduledCheckOutAt).toBe(
      "2026-09-20T04:00:00.000Z",
    );
    expect(parsed.overdue).toBe(true);
  });
  it("accepts payment-pending booking changes in stay readiness", () => {
    expect(
      parseStayReadiness({
        reservationId: "r1",
        status: "CONFIRMED",
        evaluatedAt: "2026-09-19T06:00:00.000Z",
        schedule: reservation().schedule,
        overdue: false,
        occupantRegistration: reservation().occupantRegistration,
        paymentSummary: reservation().paymentSummary,
        checkIn: {
          eligible: false,
          blockers: ["BOOKING_PAYMENT_PENDING"],
          warnings: [],
          rooms: [],
        },
        checkOut: { eligible: false, blockers: [], rooms: [] },
      }),
    ).toMatchObject({
      checkIn: {
        blockers: ["BOOKING_PAYMENT_PENDING"],
        warnings: [],
        rooms: [],
      },
    });
  });
});
