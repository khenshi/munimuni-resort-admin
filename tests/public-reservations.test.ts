import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  lookupPublicOccupants,
  lookupPublicReservation,
  replacePublicOccupants,
} from "@/lib/public-reservations/public-reservations-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const reservation = {
  bookingVersion: 1,
  changeStatus: "NONE",
  bookingReference: "MUNI-A1B2C3D4E5F60708",
  bookingType: "ADVANCE_RESERVATION",
  status: "CONFIRMED",
  package: {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Basic Day Tour",
    type: "DAY_TOUR",
    pricingMode: "PER_PERSON",
    basePrice: null,
    entrancePricePerGuest: "300.00",
    includedGuests: null,
    inclusions: [],
    accommodationRequirements: [],
  },
  stay: {
    startDate: "2026-11-01",
    endDate: "2026-11-02",
    guestCount: 2,
    numberOfNights: 0,
  },
  schedule: {
    checkInTime: "08:00",
    checkOutTime: "17:00",
    timezone: "Asia/Manila",
    scheduledCheckInAt: "2026-11-01T00:00:00.000Z",
    scheduledCheckOutAt: "2026-11-01T09:00:00.000Z",
  },
  lifecycle: {
    checkedInAt: null,
    checkedOutAt: null,
    checkedInByUserId: "33333333-3333-4333-8333-333333333333",
    checkedOutByUserId: null,
  },
  contact: {
    firstName: "Guest",
    lastName: "Person",
    email: "guest@example.com",
    phone: "+639171234567",
  },
  specialRequests: null,
  extras: [],
  occupantRegistration: {
    expectedCount: 2,
    registeredCount: 1,
    complete: false,
  },
  pricing: {
    chargedEntranceGuestCount: 2,
    packageSubtotal: "0.00",
    entranceSubtotal: "600.00",
    extrasSubtotal: "0.00",
    totalAmount: "600.00",
  },
  paymentSummary: {
    paidAmount: "300.00",
    refundedAmount: "0.00",
    netPaidAmount: "300.00",
    balanceDue: "300.00",
    state: "PARTIALLY_PAID",
  },
  deposit: {
    paymentOption: "DOWNPAYMENT",
    percentage: 50,
    requiredAmount: "300.00",
    paymentDeadline: "2026-10-25T00:00:00.000Z",
    satisfied: true,
  },
  createdAt: "2026-10-14T00:00:00.000Z",
  id: "44444444-4444-4444-8444-444444444444",
  internalNotes: "Private staff note.",
  evidenceUrl: "https://private.example/evidence.png",
};

const occupants = {
  bookingReference: "MUNI-A1B2C3D4E5F60708",
  expectedCount: 2,
  registeredCount: 1,
  complete: false,
  occupants: [
    {
      id: "22222222-2222-4222-8222-222222222222",
      firstName: "Guest",
      lastName: "Person",
      category: "ADULT",
      dateOfBirth: null,
      email: "guest@example.com",
      phone: "+639171234567",
    },
  ],
};

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("public reservation contracts", () => {
  it("uses reference-only reservation and guest-list lookups", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce(reservation)
      .mockResolvedValueOnce(occupants);

    const publicReservation = await lookupPublicReservation(
      " muni-a1b2c3d4e5f60708 ",
    );
    expect(publicReservation).toMatchObject({
      bookingReference: "MUNI-A1B2C3D4E5F60708",
      paymentSummary: { balanceDue: "300.00" },
      deposit: { paymentOption: "DOWNPAYMENT" },
    });
    expect(publicReservation).not.toHaveProperty("id");
    expect(publicReservation).not.toHaveProperty("internalNotes");
    expect(publicReservation.lifecycle).not.toHaveProperty("checkedInByUserId");
    expect(publicReservation).not.toHaveProperty("evidenceUrl");
    await expect(
      lookupPublicOccupants("muni-a1b2c3d4e5f60708"),
    ).resolves.toMatchObject({ registeredCount: 1 });

    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      1,
      "/public/reservations/lookup",
      expect.objectContaining({
        authenticated: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({
          bookingReference: "MUNI-A1B2C3D4E5F60708",
        }),
      }),
    );
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/public/reservations/occupants/lookup",
      expect.objectContaining({
        authenticated: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({
          bookingReference: "MUNI-A1B2C3D4E5F60708",
        }),
      }),
    );
  });

  it("retains email only for occupant replacement and rejects malformed reads", async () => {
    mocks.apiRequest.mockResolvedValue(occupants);
    await replacePublicOccupants({
      bookingReference: " muni-a1b2c3d4e5f60708 ",
      email: " GUEST@EXAMPLE.COM ",
      occupants: [
        {
          firstName: "Guest",
          lastName: "Person",
          category: "ADULT",
          email: "guest@example.com",
        },
      ],
    });
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/public/reservations/occupants",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          bookingReference: "MUNI-A1B2C3D4E5F60708",
          email: "guest@example.com",
          occupants: [
            {
              firstName: "Guest",
              lastName: "Person",
              category: "ADULT",
              email: "guest@example.com",
            },
          ],
        }),
      }),
    );

    const rawOccupants = {
      ...occupants,
      internalNotes: "Private staff note.",
      occupants: [
        { ...occupants.occupants[0], position: 0, evidenceUrl: "private" },
      ],
    };
    mocks.apiRequest.mockResolvedValue(rawOccupants);
    const publicOccupants = await lookupPublicOccupants(
      "MUNI-A1B2C3D4E5F60708",
    );
    expect(publicOccupants).not.toHaveProperty("internalNotes");
    expect(publicOccupants.occupants[0]).not.toHaveProperty("position");
    expect(publicOccupants.occupants[0]).not.toHaveProperty("evidenceUrl");

    mocks.apiRequest.mockResolvedValue({
      ...reservation,
      paymentSummary: { ...reservation.paymentSummary, balanceDue: "300" },
    });
    await expect(
      lookupPublicReservation("MUNI-A1B2C3D4E5F60708"),
    ).rejects.toMatchObject({
      status: 502,
    });

    mocks.apiRequest.mockResolvedValue({
      ...reservation,
      package: {
        ...reservation.package,
        id: "00000000-0000-0000-0000-000000000000",
      },
    });
    await expect(
      lookupPublicReservation("MUNI-A1B2C3D4E5F60708"),
    ).resolves.toMatchObject({
      package: { id: "00000000-0000-0000-0000-000000000000" },
    });

    mocks.apiRequest.mockResolvedValue({
      ...reservation,
      package: {
        ...reservation.package,
        id: "ffffffff-ffff-ffff-ffff-ffffffffffff",
      },
    });
    await expect(
      lookupPublicReservation("MUNI-A1B2C3D4E5F60708"),
    ).resolves.toMatchObject({
      package: { id: "ffffffff-ffff-ffff-ffff-ffffffffffff" },
    });

    mocks.apiRequest.mockResolvedValue({
      ...reservation,
      contact: { ...reservation.contact, email: "guest@example.123" },
    });
    await expect(
      lookupPublicReservation("MUNI-A1B2C3D4E5F60708"),
    ).rejects.toMatchObject({
      status: 502,
    });

    mocks.apiRequest.mockResolvedValue({
      ...reservation,
      contact: { ...reservation.contact, email: "guest..name@example.com" },
    });
    await expect(
      lookupPublicReservation("MUNI-A1B2C3D4E5F60708"),
    ).rejects.toMatchObject({
      status: 502,
    });
  });
});
