// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RevenueOverview } from "@/app/(dashboard)/payments/components/revenue-overview";

const mocks = vi.hoisted(() => ({
  sales: vi.fn(),
  summary: vi.fn(),
  trends: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: ["revenue:read"] } }),
}));

vi.mock("@/lib/revenue/revenue-api", () => ({
  getRevenueSales: mocks.sales,
  getRevenueSummary: mocks.summary,
  getRevenueTrends: mocks.trends,
}));

const summary = {
  currency: "PHP",
  timezone: "Asia/Manila",
  generatedAt: "2026-10-05T00:00:00.000Z",
  filters: {
    from: "2026-10-01",
    to: "2026-10-05",
    source: "ALL",
    method: null,
  },
  totals: {
    moneyReceived: "5000.00",
    refundsPaid: "1000.00",
    netRevenue: "4000.00",
    paymentCount: 1,
    refundCount: 1,
  },
  bySource: [],
  byMethod: [],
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
  filters: summary.filters,
  groupBy: "DAY",
  data: [
    {
      bucket: "2026-10-01",
      moneyReceived: "5000.00",
      refundsPaid: "1000.00",
      netRevenue: "4000.00",
      paymentCount: 1,
      refundCount: 1,
    },
  ],
};
const sales = {
  currency: "PHP",
  timezone: "Asia/Manila",
  generatedAt: "2026-10-05T00:00:00.000Z",
  filters: { from: "2026-10-01", to: "2026-10-05" },
  bookingSales: "5000.00",
  rentalSales: "1000.00",
  completedSales: "6000.00",
  completedStayCount: 1,
  retainedCancellationFees: "500.00",
  cancellationCount: 1,
  legacyCompletedStaysWithoutSnapshot: 2,
};

beforeEach(() => {
  mocks.summary.mockReset().mockResolvedValue(summary);
  mocks.trends.mockReset().mockResolvedValue(trends);
  mocks.sales.mockReset().mockResolvedValue(sales);
});

afterEach(cleanup);

describe("RevenueOverview", () => {
  it("displays server-provided totals, sales and trend values", async () => {
    render(<RevenueOverview />);

    expect((await screen.findAllByText("Net cash"))[0]).toBeVisible();
    expect(screen.getAllByText("₱4,000.00").length).toBeGreaterThan(0);
    expect(screen.getByText("₱6,000.00")).toBeVisible();
    expect(
      screen.getByText(
        "Checkout-recognized sales for the selected dates; source and payment-method filters do not apply.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "2 completed stays are missing an immutable sales snapshot and are excluded from totals.",
      ),
    ).toBeVisible();
    expect(mocks.summary).toHaveBeenCalledWith({});
    expect(mocks.trends).toHaveBeenCalledWith({ groupBy: "DAY" });
    expect(mocks.sales).toHaveBeenCalledWith({});
  });

  it("validates paired date filters before requesting a new range", async () => {
    render(<RevenueOverview />);
    await screen.findAllByText("Net cash");
    const calls = mocks.summary.mock.calls.length;

    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-10-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(
      screen.getByText(
        "Choose both a start and end date, or leave both blank.",
      ),
    ).toBeVisible();
    await waitFor(() => expect(mocks.summary).toHaveBeenCalledTimes(calls));
  });
});

it("separates cash overview from sales warnings and preserves filters between sections", async () => {
  const { rerender } = render(<RevenueOverview section="overview" />);
  await screen.findByText("Payments received", { selector: "p" });
  expect(screen.getByText("Total transactions")).toBeVisible();
  expect(
    screen.getByRole("img", { name: /Daily cash trends in Philippine pesos/ }),
  ).toBeVisible();
  expect(screen.queryByText("Cumulative collection")).not.toBeInTheDocument();
  expect(
    screen.queryByText(/missing an immutable sales snapshot/),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "2026-10-01" },
  });
  rerender(<RevenueOverview section="sales" />);
  expect(screen.getByText("Cumulative collection")).toBeVisible();
  expect(screen.getByText("Total completed sales")).toBeVisible();
  expect(screen.getByText(/missing an immutable sales snapshot/)).toBeVisible();
  expect(screen.getByLabelText("From")).toHaveValue("2026-10-01");
  expect(screen.queryByLabelText("Method")).not.toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(mocks.summary).toHaveBeenCalledTimes(1);
});
