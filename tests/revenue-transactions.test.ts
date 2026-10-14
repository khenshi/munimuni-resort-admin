import { beforeEach, describe, expect, it, vi } from "vitest";
import { listRevenueTransactions } from "@/lib/revenue/revenue-api";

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
});
