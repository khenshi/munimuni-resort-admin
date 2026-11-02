import { afterEach, describe, expect, it, vi } from "vitest";
import {
  bookingFileFingerprint,
  bookingQuoteError,
  manilaBookingToday,
  paymentProofError,
} from "@/lib/reservations/create-booking";
import { quotePublicReservation } from "@/lib/catalog/public-catalog-api";
import { ApiRequestError } from "@/lib/api";
afterEach(() => vi.unstubAllGlobals());

const quote = {
  package: {
    id: "p1",
    name: "Day tour",
    type: "DAY_TOUR",
    pricingMode: "PER_PERSON",
  },
  stay: {
    startDate: "2026-10-10",
    endDate: "2026-10-10",
    guestCount: 1,
    numberOfNights: 0,
  },
  availability: {
    available: true,
    unavailableReasons: [],
    accommodationCapacity: [],
    dayTourCapacity: null,
  },
  pricing: {
    basePricePerNight: null,
    chargedEntranceGuestCount: 1,
    packageSubtotal: "0.00",
    entranceSubtotal: "1200.00",
    extrasSubtotal: "0.00",
    totalAmount: "1200.00",
  },
  extras: [],
  schedule: {
    checkInTime: "08:00",
    checkOutTime: "17:00",
    timezone: "Asia/Manila",
    scheduledCheckInAt: "2026-10-10T00:00:00.000Z",
    scheduledCheckOutAt: "2026-10-10T09:00:00.000Z",
  },
  payment: {
    fullPaymentRequired: false,
    requiredAmount: "600.00",
    fullAmount: "1200.00",
    downpaymentPercentage: 50,
  },
};
describe("staff creation contract", () => {
  it("distinguishes unreadable quotes from temporary service and connection failures", () => {
    expect(
      bookingQuoteError(
        new ApiRequestError({
          status: 502,
          message: "The server returned an unexpected catalog response.",
        }),
      ),
    ).toMatch(/details could not be read/);
    expect(
      bookingQuoteError(
        new ApiRequestError({ status: 500, message: "Internal server error" }),
      ),
    ).toMatch(/Try again shortly/);
    expect(
      bookingQuoteError(
        new ApiRequestError({
          status: 0,
          message: "Connection lost. Check your connection and try again.",
        }),
      ),
    ).toMatch(/Connection lost/);
    expect(bookingQuoteError(new TypeError("Invalid response"))).toMatch(
      /Refresh/,
    );
  });
  it("uses Manila's date across the UTC midnight boundary", () => {
    expect(manilaBookingToday(new Date("2026-10-09T16:00:00Z"))).toBe(
      "2026-10-10",
    );
    expect(manilaBookingToday(new Date("2026-10-09T15:59:59Z"))).toBe(
      "2026-10-09",
    );
  });
  it("binds retries to actual file content even when metadata matches", async () => {
    const first = new File(["first"], "proof.png", {
      type: "image/png",
      lastModified: 0,
    });
    const changed = new File(["other"], "proof.png", {
      type: "image/png",
      lastModified: 0,
    });
    expect(await bookingFileFingerprint(first)).toEqual(
      await bookingFileFingerprint(first),
    );
    expect(await bookingFileFingerprint(first)).not.toEqual(
      await bookingFileFingerprint(changed),
    );
  });
  it("rejects invalid or oversized evidence", () => {
    expect(
      paymentProofError(
        new File(["x"], "file.pdf", { type: "application/pdf" }),
      ),
    ).toMatch(/JPEG/);
    expect(
      paymentProofError(new File([], "empty.png", { type: "image/png" })),
    ).toMatch(/non-empty/);
    expect(
      paymentProofError(
        new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
          type: "image/png",
        }),
      ),
    ).toMatch(/5 MB/);
    expect(
      paymentProofError(new File(["x"], "proof.png", { type: "image/png" })),
    ).toBeNull();
  });
  it("accepts backend downpayment quotes and rejects invalid policy values", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(quote), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const input = { packageId: "p1", startDate: "2026-10-10", guestCount: 1 };
    expect((await quotePublicReservation(input)).payment).toEqual(
      quote.payment,
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      selectedExtras: [],
    });
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(quote), {
        headers: { "content-type": "application/json" },
      }),
    );
    await quotePublicReservation({
      ...input,
      selectedExtras: [{ extraId: "extra-1", quantity: 2 }],
      voucherCode: "STAY10",
    });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toMatchObject({
      selectedExtras: [{ extraId: "extra-1", quantity: 2 }],
      voucherCode: "STAY10",
    });
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          ...quote,
          payment: { ...quote.payment, downpaymentPercentage: 101 },
        }),
        { headers: { "content-type": "application/json" } },
      ),
    );
    await expect(quotePublicReservation(input)).rejects.toThrow();
  });
});
