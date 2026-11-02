import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createCheckoutHold,
  getCheckoutHold,
  parseCheckoutHold,
} from "@/lib/checkout-holds/checkout-holds-api";
import {
  createStaffCheckoutHold,
  getStaffCheckoutHold,
} from "@/lib/checkout-holds/staff-checkout-holds-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const hold = {
  reference: "HOLD-0123456789ABCDEF",
  status: "ACTIVE",
  expiresAt: "2026-10-16T04:10:00.000Z",
  totalAmount: "1200.00",
  paymentOption: "DOWNPAYMENT",
  downpaymentPercentage: 50,
  requiredInitialAmount: "600.00",
  inventoryHeld: true,
  booking: {
    package: {
      id: "0cbf350d-edcf-49d0-b596-6e42a45be829",
      name: "Basic Day Tour",
      type: "DAY_TOUR",
      pricingMode: "PER_PERSON",
      basePrice: null,
      entrancePricePerGuest: "600.00",
      includedGuests: null,
      inclusions: [{ text: "Pool access", position: 0 }],
      accommodationRequirements: [],
    },
    stay: {
      startDate: "2026-10-16",
      endDate: "2026-10-16",
      guestCount: 2,
      numberOfNights: 0,
    },
    contact: {
      firstName: "Maria",
      lastName: "Santos",
      email: "maria@example.com",
      phone: "+639171234567",
    },
    specialRequests: null,
    extras: [],
    pricing: {
      chargedEntranceGuestCount: 2,
      packageSubtotal: "0.00",
      entranceSubtotal: "1200.00",
      extrasSubtotal: "0.00",
      totalAmount: "1200.00",
    },
    schedule: {
      checkInTime: "08:00",
      checkOutTime: "17:00",
      timezone: "Asia/Manila",
      scheduledCheckInAt: "2026-10-16T00:00:00.000Z",
      scheduledCheckOutAt: "2026-10-16T09:00:00.000Z",
    },
  },
};

beforeEach(() => vi.resetAllMocks());

describe("checkout hold contract", () => {
  it("creates a hold with only documented booking fields", async () => {
    mocks.apiRequest.mockResolvedValue(hold);
    await createCheckoutHold({
      packageId: "0cbf350d-edcf-49d0-b596-6e42a45be829",
      startDate: "2026-10-16",
      guestCount: 2,
      firstName: "Maria",
      lastName: "Santos",
      email: "maria@example.com",
      phone: "+639171234567",
      selectedExtras: [{ extraId: "11111111-1111-4111-8111-111111111111" }],
      voucherCode: "STAY10",
      paymentOption: "DOWNPAYMENT",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
    });
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/public/checkout-holds",
      expect.objectContaining({
        method: "POST",
        authenticated: false,
        retryOnUnauthorized: false,
        body: JSON.stringify({
          packageId: "0cbf350d-edcf-49d0-b596-6e42a45be829",
          startDate: "2026-10-16",
          guestCount: 2,
          firstName: "Maria",
          lastName: "Santos",
          email: "maria@example.com",
          phone: "+639171234567",
          selectedExtras: [{ extraId: "11111111-1111-4111-8111-111111111111" }],
          voucherCode: "STAY10",
          paymentOption: "DOWNPAYMENT",
          idempotencyKey: "22222222-2222-4222-8222-222222222222",
        }),
      }),
    );
  });

  it("refreshes a hold by its encoded reference", async () => {
    mocks.apiRequest.mockResolvedValue(hold);
    await getCheckoutHold(" hold-0123456789abcdef ");
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/public/checkout-holds/HOLD-0123456789ABCDEF",
      { authenticated: false, retryOnUnauthorized: false },
    );
  });

  it("rejects an invalid hold response", () => {
    expect(() => parseCheckoutHold({ ...hold, status: "PENDING" })).toThrow();
    expect(() =>
      parseCheckoutHold({
        ...hold,
        reference: "PAYREQ-0123456789ABCDEF",
      }),
    ).toThrow();
  });

  it("uses protected staff hold routes and keeps public references separate", async () => {
    mocks.apiRequest.mockResolvedValue({
      ...hold,
      reference: "STAFF-HOLD-0123456789ABCDEF",
    });
    await createStaffCheckoutHold({
      packageId: "0cbf350d-edcf-49d0-b596-6e42a45be829",
      startDate: "2026-10-16",
      guestCount: 2,
      firstName: "Maria",
      lastName: "Santos",
      email: "maria@example.com",
      phone: "+639171234567",
      voucherCode: "STAY10",
      paymentOption: "DOWNPAYMENT",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
    });
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/checkout-holds/staff",
      expect.objectContaining({ method: "POST", body: expect.any(String) }),
    );
    expect(JSON.parse(mocks.apiRequest.mock.calls[0][1].body).voucherCode).toBe(
      "STAY10",
    );
    expect(mocks.apiRequest.mock.calls[0][1].authenticated).not.toBe(false);

    await getStaffCheckoutHold(" staff-hold-0123456789abcdef ");
    expect(mocks.apiRequest).toHaveBeenLastCalledWith(
      "/checkout-holds/staff/STAFF-HOLD-0123456789ABCDEF",
    );
    expect(() =>
      parseCheckoutHold({ ...hold, reference: "STAFF-HOLD-0123456789ABCDEF" }),
    ).toThrow();
  });
});
