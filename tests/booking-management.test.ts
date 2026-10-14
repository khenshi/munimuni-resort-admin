import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getBookingFeePolicy,
  listGuestBookingChanges,
  previewGuestBookingChange,
  requestBookingManagementOtp,
  submitGuestBookingChange,
  verifyBookingManagementOtp,
  withdrawGuestBookingChange,
} from "@/lib/booking-management/booking-management-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const token = "a".repeat(64);
const feeQuote = {
  version: 1,
  configuredFee: "500.00",
  appliedFee: "500.00",
  refundableBeforeFee: "5000.00",
  revisedCharges: "0.00",
  revisedPayable: "0.00",
  netRefund: "4500.00",
  balanceDue: "0.00",
  availablePayments: "5000.00",
};
const serverFeeQuote = {
  ...feeQuote,
  internalReason: "Must never be exposed.",
};
const serverProposal = {
  package: {
    id: "44444444-4444-4444-8444-444444444444",
    name: "Overnight package",
    type: "OVERNIGHT",
    pricingMode: "PER_PERSON",
    basePrice: "1000.00",
    entrancePricePerGuest: null,
    includedGuests: null,
    inclusions: [{ text: "Breakfast", position: -1 }],
    accommodationRequirements: [
      {
        accommodationTypeId: "55555555-5555-4555-8555-555555555555",
        accommodationTypeName: "Cabin",
        maxGuestsPerUnit: 4,
        quantity: 1,
        internalReason: "Must never be exposed.",
      },
    ],
    internalReason: "Must never be exposed.",
  },
  stay: {
    startDate: "2026-11-01",
    endDate: "2026-11-02",
    guestCount: 2,
    numberOfNights: 1,
    internalReason: "Must never be exposed.",
  },
  contact: {
    firstName: "Guest",
    lastName: "Person",
    email: "guest@example.com",
    phone: "+639171234567",
    internalReason: "Must never be exposed.",
  },
  specialRequests: null,
  extras: [
    {
      id: "66666666-6666-4666-8666-666666666666",
      name: "Breakfast",
      pricingMode: "PER_GUEST",
      unitPrice: "100.00",
      quantity: 2,
      subtotal: "200.00",
      effect: "NONE",
      earlyCheckInTime: null,
      internalReason: "Must never be exposed.",
    },
  ],
  pricing: {
    chargedEntranceGuestCount: 2,
    packageSubtotal: "2000.00",
    entranceSubtotal: "0.00",
    extrasSubtotal: "200.00",
    totalAmount: "2200.00",
    internalReason: "Must never be exposed.",
  },
  schedule: {
    checkInTime: "14:00",
    checkOutTime: "12:00",
    timezone: "Asia/Manila",
  },
  internalReason: "Must never be exposed.",
};
const serverSettlement = {
  id: "77777777-7777-4777-8777-777777777777",
  agreedAmount: "500.00",
  retainedFee: "200.00",
  configuredFee: "200.00",
  appliedFee: "200.00",
  waivedFee: null,
  refundedAmount: "0.00",
  remainingAmount: "500.00",
  evidenceUrl: "https://private.example/evidence.png",
};
const change = {
  id: "11111111-1111-4111-8111-111111111111",
  reservationId: "22222222-2222-4222-8222-222222222222",
  kind: "CANCELLATION",
  status: "PENDING",
  source: "GUEST",
  bookingVersion: 2,
  proposal: null,
  feeQuote: serverFeeQuote,
  guestReason: "Plans changed.",
  guestMessage: null,
  createdAt: "2026-10-14T02:00:00.000Z",
  decidedAt: null,
  settlement: null,
  internalReason: "Must never be exposed.",
};

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe("booking management API", () => {
  it("requests and verifies OTP without using staff authentication", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({
        message: "If the booking is eligible, a code will be sent.",
      })
      .mockResolvedValueOnce({
        managementToken: token,
        expiresAt: "2026-10-14T02:15:00.000Z",
      });

    await expect(
      requestBookingManagementOtp({
        bookingReference: " muni-a1b2c3d4e5f60708 ",
        email: " GUEST@EXAMPLE.COM ",
      }),
    ).resolves.toEqual({
      message: "If the booking is eligible, a code will be sent.",
    });
    await expect(
      verifyBookingManagementOtp({
        bookingReference: "muni-a1b2c3d4e5f60708",
        email: "guest@example.com",
        otp: " 012345 ",
      }),
    ).resolves.toEqual({
      managementToken: token,
      expiresAt: "2026-10-14T02:15:00.000Z",
    });

    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      1,
      "/public/booking-management/otp",
      expect.objectContaining({
        authenticated: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({
          bookingReference: "MUNI-A1B2C3D4E5F60708",
          email: "guest@example.com",
        }),
      }),
    );
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/public/booking-management/otp/verify",
      expect.objectContaining({
        authenticated: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({
          bookingReference: "MUNI-A1B2C3D4E5F60708",
          email: "guest@example.com",
          otp: "012345",
        }),
      }),
    );
  });

  it("rejects non-ISO management-token expiry timestamps", async () => {
    mocks.apiRequest.mockResolvedValue({
      managementToken: token,
      expiresAt: "2026-02-30T02:00:00.000Z",
    });

    await expect(
      verifyBookingManagementOtp({
        bookingReference: "muni-a1b2c3d4e5f60708",
        email: "guest@example.com",
        otp: "012345",
      }),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("sends the management token only in the Authorization header and projects guest-safe history", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({
        currency: "PHP",
        bookingChangeFee: "200.00",
        bookingCancellationFee: "500.00",
        approvalRequired: true,
      })
      .mockResolvedValueOnce({ data: [change], page: 1, limit: 20, total: 1 })
      .mockResolvedValueOnce({ ...change, status: "WITHDRAWN" });

    await getBookingFeePolicy(token);
    const history = await listGuestBookingChanges(token, {
      page: 1,
      limit: 20,
    });
    const withdrawn = await withdrawGuestBookingChange(token, "change/1");

    expect(history.data[0]).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      reservationId: "22222222-2222-4222-8222-222222222222",
      kind: "CANCELLATION",
      status: "PENDING",
      source: "GUEST",
      bookingVersion: 2,
      proposal: null,
      feeQuote,
      guestReason: "Plans changed.",
      guestMessage: null,
      createdAt: "2026-10-14T02:00:00.000Z",
      decidedAt: null,
      settlement: null,
    });
    expect(withdrawn.status).toBe("WITHDRAWN");
    for (const call of mocks.apiRequest.mock.calls) {
      const options = call[1] as RequestInit & {
        authenticated: boolean;
        retryOnUnauthorized: boolean;
      };
      expect(options.authenticated).toBe(false);
      expect(options.retryOnUnauthorized).toBe(false);
      expect(new Headers(options.headers).get("Authorization")).toBe(
        `Bearer ${token}`,
      );
    }
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/public/booking-management/requests?page=1&limit=20",
      expect.anything(),
    );
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      3,
      "/public/booking-management/requests/change%2F1/withdraw",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("keeps preview amounts server-driven and rejects malformed management responses", async () => {
    mocks.apiRequest.mockResolvedValue({
      previewToken: "b".repeat(64),
      expiresAt: "2026-10-14T02:15:00.000Z",
      bookingVersion: 2,
      kind: "CANCELLATION",
      proposal: serverProposal,
      feeQuote,
      maximumRefund: "4500.00",
      balanceDue: "0.00",
    });
    await expect(
      previewGuestBookingChange(token, { kind: "CANCELLATION" }),
    ).resolves.toMatchObject({
      maximumRefund: "4500.00",
      balanceDue: "0.00",
      proposal: { schedule: { checkInTime: "14:00", checkOutTime: "12:00" } },
    });

    mocks.apiRequest.mockResolvedValue({
      data: [{ ...change, feeQuote: { ...serverFeeQuote, netRefund: "4500" } }],
      page: 1,
      limit: 20,
      total: 1,
    });
    await expect(listGuestBookingChanges(token)).rejects.toMatchObject({
      status: 502,
    });

    mocks.apiRequest.mockResolvedValue({ ...change, status: "UNKNOWN" });
    await expect(
      submitGuestBookingChange(token, {
        previewToken: "b".repeat(64),
        acknowledgeFees: true,
        reason: "Plans changed.",
        idempotencyKey: "33333333-3333-4333-8333-333333333333",
      }),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("accepts guest-safe amendment history and strips nested private fields", async () => {
    mocks.apiRequest.mockResolvedValue({
      data: [
        {
          ...change,
          proposal: serverProposal,
          settlement: serverSettlement,
        },
      ],
      page: 1,
      limit: 20,
      total: 1,
    });

    const result = await listGuestBookingChanges(token);
    const item = result.data[0];
    expect(item.proposal).toMatchObject({
      package: { id: "44444444-4444-4444-8444-444444444444" },
      schedule: { checkInTime: "14:00", checkOutTime: "12:00" },
    });
    expect(item.proposal).not.toHaveProperty("internalReason");
    expect(item.proposal?.package).not.toHaveProperty("internalReason");
    expect(item.proposal?.schedule).not.toHaveProperty("timezone");
    expect(item.settlement).toEqual({
      id: "77777777-7777-4777-8777-777777777777",
      agreedAmount: "500.00",
      retainedFee: "200.00",
      configuredFee: "200.00",
      appliedFee: "200.00",
      waivedFee: null,
      refundedAmount: "0.00",
      remainingAmount: "500.00",
    });
    expect(item.settlement).not.toHaveProperty("evidenceUrl");
  });

  it("forwards the same submission identity unchanged for caller-managed retries", async () => {
    mocks.apiRequest.mockResolvedValue(change);
    const input = {
      previewToken: "b".repeat(64),
      acknowledgeFees: true as const,
      reason: "Plans changed.",
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
    };

    await submitGuestBookingChange(token, input);
    await submitGuestBookingChange(token, input);

    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      1,
      "/public/booking-management/requests",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(input),
      }),
    );
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/public/booking-management/requests",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(input),
      }),
    );
  });
});
