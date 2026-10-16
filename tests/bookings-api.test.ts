import { beforeEach, describe, expect, it, vi } from "vitest";
import { listBookings } from "@/lib/bookings/bookings-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const reservationId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const packageId = "33333333-3333-4333-8333-333333333333";

const reservation = {
  key: `reservation:${reservationId}`,
  source: "RESERVATION",
  id: reservationId,
  reservationId,
  bookingPaymentRequestId: null,
  reference: "MUNI-A1B2C3D4E5F60708",
  status: "CONFIRMED",
  reservationStatus: "CONFIRMED",
  requestStatus: null,
  verificationState: "VERIFIED",
  paymentOption: "FULL",
  requiredInitialAmount: "1200.00",
  submittedAmount: null,
  paymentSummary: {
    paidAmount: "1200.00",
    refundedAmount: "0.00",
    netPaidAmount: "1200.00",
    balanceDue: "0.00",
    state: "PAID",
  },
  balanceDue: "0.00",
  inventoryHeld: true,
  units: [],
  package: {
    id: packageId,
    name: "Basic Day Tour",
    type: "DAY_TOUR",
    pricingMode: "PER_PERSON",
  },
  stay: { startDate: "2026-10-05", endDate: "2026-10-05", guestCount: 2 },
  contact: {
    firstName: "Maria",
    lastName: "Santos",
    email: "maria@example.com",
    phone: "+639171234567",
  },
  createdAt: "2026-10-03T09:00:00.000Z",
  submittedAt: null,
};

const request = {
  key: `booking-payment-request:${requestId}`,
  source: "BOOKING_PAYMENT_REQUEST",
  id: requestId,
  reservationId: null,
  bookingPaymentRequestId: requestId,
  reference: "PAYREQ-A1B2C3D4E5F60708",
  status: "PENDING",
  reservationStatus: null,
  requestStatus: "PENDING_REVIEW",
  verificationState: "PENDING_REVIEW",
  paymentOption: "DOWNPAYMENT",
  requiredInitialAmount: "600.00",
  submittedAmount: "600.00",
  paymentSummary: null,
  balanceDue: null,
  inventoryHeld: true,
  units: [
    {
      id: "44444444-4444-4444-8444-444444444444",
      code: "ROOM-01",
      name: "Room 01",
      accommodationTypeId: "55555555-5555-4555-8555-555555555555",
    },
  ],
  package: {
    id: packageId,
    name: "Basic Overnight",
    type: "OVERNIGHT",
    pricingMode: "FIXED",
  },
  stay: { startDate: "2026-10-05", endDate: "2026-10-06", guestCount: 2 },
  contact: {
    firstName: "Jose",
    lastName: "Cruz",
    email: "jose@example.com",
    phone: "+639181234567",
  },
  createdAt: "2026-10-02T09:00:00.000Z",
  submittedAt: "2026-10-02T09:00:00.000Z",
};

const pagination = { page: 1, limit: 20, total: 2, totalPages: 1 };

beforeEach(() => vi.resetAllMocks());

describe("Unified bookings API", () => {
  it("sends supported filters and parses mixed source rows", async () => {
    mocks.apiRequest.mockResolvedValue({
      data: [reservation, request],
      pagination,
    });
    const result = await listBookings({
      search: " Maria ",
      source: "ALL",
      status: "PENDING",
      type: "OVERNIGHT",
      from: "2026-10-01",
      to: "2026-10-31",
      page: 2,
      limit: 20,
    });
    const url = new URL(
      mocks.apiRequest.mock.calls[0][0],
      "https://test.local",
    );
    expect(url.pathname).toBe("/bookings");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      search: "Maria",
      status: "PENDING",
      type: "OVERNIGHT",
      from: "2026-10-01",
      to: "2026-10-31",
      page: "2",
      limit: "20",
    });
    expect(result.data.map((item) => item.source)).toEqual([
      "RESERVATION",
      "BOOKING_PAYMENT_REQUEST",
    ]);
    expect(result.data[1].paymentSummary).toBeNull();
    expect(result.data[1].balanceDue).toBeNull();
  });

  it.each([
    { status: "UNKNOWN" },
    { paymentSummary: { paidAmount: "1.00" } },
    { balanceDue: "1" },
    { createdAt: "invalid" },
    { pagination: { ...pagination, page: 0 } },
    { pagination: { ...pagination, total: -1 } },
  ])("rejects malformed unified booking responses: %j", async (change) => {
    mocks.apiRequest.mockResolvedValue({
      data: [{ ...reservation, ...change }],
      pagination,
      ...(change.pagination ? { pagination: change.pagination } : {}),
    });
    await expect(listBookings()).rejects.toMatchObject({ status: 502 });
  });
});
