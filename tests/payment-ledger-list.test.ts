import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPaymentEvidence,
  getRefundEvidence,
  listPaymentLedger,
} from "@/lib/payments/payment-ledger-api";
import { listPaymentSubmissions } from "@/lib/payments/payment-submissions-api";
import { listStaffBookingPaymentRequests } from "@/lib/booking-payments/booking-payments-api";
const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));
const entry = {
  id: "payment-1",
  paymentId: "payment-1",
  reference: "PAY-001",
  kind: "PAYMENT",
  purpose: "RESERVATION_BALANCE",
  amount: "1250.00",
  method: "CASH",
  occurredAt: "2026-10-09T04:00:00.000Z",
  voidedAt: null,
  voidReason: null,
  note: null,
  externalReference: null,
  recordedBy: "Test Staff",
  reservationId: "reservation-1",
  bookingReference: "MUNI-001",
  contactName: "Test Guest",
};
const pagination = { page: 1, limit: 10, total: 1, totalPages: 1 };
beforeEach(() => vi.resetAllMocks());
describe("Payment list contracts", () => {
  it("loads private payment and refund evidence through their scoped routes", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce({
        url: "https://media.example/payment-proof",
        expiresAt: "2026-10-09T04:05:00.000Z",
      })
      .mockResolvedValueOnce({
        url: "https://media.example/refund-proof",
        expiresAt: "2026-10-09T04:05:00.000Z",
      });

    await expect(getPaymentEvidence("payment/1")).resolves.toEqual({
      url: "https://media.example/payment-proof",
      expiresAt: "2026-10-09T04:05:00.000Z",
    });
    await expect(getRefundEvidence("refund/1")).resolves.toEqual({
      url: "https://media.example/refund-proof",
      expiresAt: "2026-10-09T04:05:00.000Z",
    });
    expect(mocks.apiRequest.mock.calls[0][0]).toBe(
      "/payments/payment%2F1/evidence",
    );
    expect(mocks.apiRequest.mock.calls[1][0]).toBe(
      "/payment-refunds/refund%2F1/evidence",
    );
  });

  it("sends server-side ledger filters and preserves exact decimal amounts", async () => {
    mocks.apiRequest.mockResolvedValue({ data: [entry], pagination });
    const result = await listPaymentLedger({
      search: "MUNI & Guest",
      from: "2026-10-01",
      to: "2026-10-09",
      method: "CASH",
      kind: "PAYMENT",
      status: "ACTIVE",
      page: 1,
      limit: 10,
    });
    const url = new URL(
      mocks.apiRequest.mock.calls[0][0],
      "https://test.local",
    );
    expect(url.pathname).toBe("/payments");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      search: "MUNI & Guest",
      from: "2026-10-01",
      to: "2026-10-09",
      method: "CASH",
      kind: "PAYMENT",
      status: "ACTIVE",
      page: "1",
      limit: "10",
    });
    expect(result.data[0].amount).toBe("1250.00");
  });
  it.each([
    { amount: 1250 },
    { purpose: "UNKNOWN" },
    { occurredAt: "invalid" },
    { voidedAt: "invalid" },
    { method: "GATEWAY" },
  ])("rejects malformed ledger entries: %j", async (change) => {
    mocks.apiRequest.mockResolvedValue({
      data: [{ ...entry, ...change }],
      pagination,
    });
    await expect(listPaymentLedger()).rejects.toMatchObject({ status: 502 });
  });
  it("validates pagination and sends the same filters to both review queues", async () => {
    mocks.apiRequest.mockResolvedValueOnce({
      data: [],
      pagination: { ...pagination, total: -1 },
    });
    await expect(listPaymentLedger()).rejects.toMatchObject({ status: 502 });
    mocks.apiRequest.mockResolvedValue({
      data: [],
      pagination: { ...pagination, total: 0, totalPages: 0 },
    });
    const query = {
      status: "ALL" as const,
      method: "BANK_TRANSFER" as const,
      search: "guest@example.test",
      from: "2026-10-01",
      to: "2026-10-09",
      page: 2,
      limit: 10,
    };
    await listPaymentSubmissions(query);
    await listStaffBookingPaymentRequests({
      status: query.status,
      search: query.search,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });
    for (const [path] of mocks.apiRequest.mock.calls.slice(1)) {
      const params = new URL(path, "https://test.local").searchParams;
      expect(params.get("status")).not.toBe("ALL");
      expect(params.has("method")).toBe(false);
      expect(params.has("search")).toBe(false);
      expect(params.has("from")).toBe(false);
      expect(params.has("to")).toBe(false);
      expect(params.get("page")).toBe("1");
      expect(params.get("limit")).toBe("100");
    }
  });
});
