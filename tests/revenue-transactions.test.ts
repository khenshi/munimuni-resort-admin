import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getRevenueSales,
  getRevenueSummary,
  getRevenueTrends,
  listRevenueTransactions,
} from "@/lib/revenue/revenue-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
}));

const transaction = {
  id: "9bd846a6-13e0-47d3-8fd8-f79bfa2215bc",
  reference: "REF-A1B2C3D4E5F60708",
  direction: "OUT",
  amount: "-1250.00",
  movementAt: "2026-10-02T00:00:00.000Z",
  source: "BOOKING",
  method: "BANK_TRANSFER",
  receivingAccountId: null,
  receivingAccountSnapshot: null,
  status: "VOIDED",
  voidedAt: "2026-10-03T00:00:00.000Z",
  includedInTotals: false,
  paymentId: "9bd846a6-13e0-47d3-8fd8-f79bfa2215bc",
  paymentReference: "PAY-A1B2C3D4E5F60708",
  externalReference: "BANK-REFUND-123",
  hasEvidence: true,
  reservationId: "ae453ebd-aec4-46bb-8329-b8d1b8b7fa80",
  bookingReference: "MUNI-A1B2C3D4E5F60708",
  equipmentRentalId: null,
  rentalReference: null,
};
const response = {
  currency: "PHP",
  timezone: "Asia/Manila",
  generatedAt: "2026-10-05T00:00:00.000Z",
  filters: {
    from: "2026-10-01",
    to: "2026-10-05",
    source: "ALL",
    method: null,
  },
  direction: "ALL",
  status: "ALL",
  data: [transaction],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
};
const totals = {
  moneyReceived: "5000.00",
  refundsPaid: "1000.00",
  netRevenue: "4000.00",
  paymentCount: 1,
  refundCount: 1,
};
const summary = {
  currency: "PHP",
  timezone: "Asia/Manila",
  generatedAt: "2026-10-05T00:00:00.000Z",
  filters: {
    from: "2026-10-01",
    to: "2026-10-05",
    source: "BOOKING",
    method: "CASH",
  },
  totals,
  bySource: [{ source: "BOOKING", ...totals }],
  byMethod: [{ method: "CASH", ...totals }],
  cumulative: {
    asOf: "2026-10-05T00:00:00.000Z",
    scope: "ALL_SOURCES_ALL_METHODS",
    netCollectedToDate: "12000.00",
    outstandingAgreedRefunds: "500.00",
  },
};
const trends = {
  currency: "PHP",
  timezone: "Asia/Manila",
  generatedAt: "2026-10-05T00:00:00.000Z",
  filters: {
    from: "2026-10-01",
    to: "2026-10-05",
    source: "ALL",
    method: null,
  },
  groupBy: "DAY",
  data: [{ bucket: "2026-10-01", ...totals }],
};
const sales = {
  currency: "PHP",
  timezone: "Asia/Manila",
  generatedAt: "2026-10-05T00:00:00.000Z",
  filters: { from: "2026-10-01", to: "2026-10-05" },
  bookingGrossSales: "5500.00",
  bookingDiscounts: "500.00",
  bookingSales: "5000.00",
  rentalSales: "1000.00",
  completedSales: "6000.00",
  completedStayCount: 1,
  retainedCancellationFees: "500.00",
  cancellationCount: 1,
  legacyCompletedStaysWithoutSnapshot: 0,
};

beforeEach(() => vi.resetAllMocks());

describe("Revenue transaction contracts", () => {
  it("calls the live route with only supported filters and preserves signed amounts", async () => {
    mocks.apiRequest.mockResolvedValue(response);
    const result = await listRevenueTransactions({
      from: "2026-10-01",
      to: "2026-10-05",
      source: "ALL",
      method: "BANK_TRANSFER",
      direction: "OUT",
      status: "VOIDED",
      page: 2,
      limit: 10,
    });
    const url = new URL(
      mocks.apiRequest.mock.calls[0][0],
      "https://test.local",
    );
    expect(url.pathname).toBe("/revenue/transactions");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      from: "2026-10-01",
      to: "2026-10-05",
      method: "BANK_TRANSFER",
      direction: "OUT",
      status: "VOIDED",
      page: "2",
      limit: "10",
    });
    expect(result.data[0].amount).toBe("-1250.00");
  });

  it.each([
    { currency: "USD" },
    { timezone: "UTC" },
    { data: [{ ...transaction, amount: "1250" }] },
    { data: [{ ...transaction, direction: "SIDEWAYS" }] },
    { data: [{ ...transaction, receivingAccountId: 123 }] },
    { pagination: { ...response.pagination, total: -1 } },
  ])("rejects malformed revenue responses: %j", async (change) => {
    mocks.apiRequest.mockResolvedValue({ ...response, ...change });
    await expect(listRevenueTransactions()).rejects.toMatchObject({
      status: 502,
    });
  });

  it("loads summary, trends and completed sales with contract filters", async () => {
    mocks.apiRequest
      .mockResolvedValueOnce(summary)
      .mockResolvedValueOnce({ ...trends, groupBy: "MONTH" })
      .mockResolvedValueOnce(sales);

    const summaryResult = await getRevenueSummary({
      from: "2026-10-01",
      to: "2026-10-05",
      source: "BOOKING",
      method: "CASH",
    });
    const trendsResult = await getRevenueTrends({
      from: "2026-10-01",
      to: "2026-10-05",
      groupBy: "MONTH",
    });
    const salesResult = await getRevenueSales({
      from: "2026-10-01",
      to: "2026-10-05",
    });

    expect(summaryResult.totals.netRevenue).toBe("4000.00");
    expect(trendsResult.groupBy).toBe("MONTH");
    expect(salesResult.completedSales).toBe("6000.00");
    expect(salesResult.bookingGrossSales).toBe("5500.00");
    expect(salesResult.bookingDiscounts).toBe("500.00");
    expect(salesResult.bookingSales).toBe("5000.00");
    expect(
      mocks.apiRequest.mock.calls.map(([path]) => {
        const url = new URL(path, "https://test.local");
        return [url.pathname, Object.fromEntries(url.searchParams)];
      }),
    ).toEqual([
      [
        "/revenue/summary",
        {
          from: "2026-10-01",
          to: "2026-10-05",
          source: "BOOKING",
          method: "CASH",
        },
      ],
      [
        "/revenue/trends",
        { from: "2026-10-01", to: "2026-10-05", groupBy: "MONTH" },
      ],
      ["/revenue/sales", { from: "2026-10-01", to: "2026-10-05" }],
    ]);
  });

  it.each([
    { totals: { ...totals, netRevenue: "4000" } },
    { cumulative: { ...summary.cumulative, scope: "UNKNOWN" } },
  ])("rejects malformed summary responses: %j", async (change) => {
    mocks.apiRequest.mockResolvedValue({ ...summary, ...change });
    await expect(getRevenueSummary()).rejects.toMatchObject({ status: 502 });
  });

  it("rejects malformed trends and sales responses", async () => {
    mocks.apiRequest.mockResolvedValueOnce({
      ...trends,
      data: [{ ...trends.data[0], paymentCount: -1 }],
    });
    await expect(getRevenueTrends()).rejects.toMatchObject({ status: 502 });

    mocks.apiRequest.mockResolvedValueOnce({
      ...sales,
      completedSales: "6000",
    });
    await expect(getRevenueSales()).rejects.toMatchObject({ status: 502 });
  });
});
