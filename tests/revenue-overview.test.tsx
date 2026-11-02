// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RevenueOverview } from "@/app/(dashboard)/payments/components/revenue-overview";

const mocks = vi.hoisted(() => ({
  permissions: ["revenue:read"],
  push: vi.fn(),
  sales: vi.fn(),
  summary: vi.fn(),
  trends: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { permissions: mocks.permissions } }),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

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
  bookingGrossSales: "5500.00",
  bookingDiscounts: "500.00",
  bookingSales: "5000.00",
  rentalSales: "1000.00",
  completedSales: "6000.00",
  completedStayCount: 1,
  retainedCancellationFees: "500.00",
  cancellationCount: 1,
  legacyCompletedStaysWithoutSnapshot: 2,
};

beforeEach(() => {
  mocks.permissions = ["revenue:read"];
  mocks.push.mockClear();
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
        "Recognized sales reflect completed resort services. Collected payments may be received earlier or later. Retained cancellation fees are shown separately and are not included in the completed-service total.",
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
  await screen.findByText("Total Collected");
  expect(screen.getByText("Transactions", { selector: "p" })).toBeVisible();
  expect(
    screen.getByRole("img", {
      name: /Monthly collections and refunds in Philippine pesos/,
    }),
  ).toBeVisible();
  expect(screen.queryByText("Cumulative collection")).not.toBeInTheDocument();
  expect(
    screen.queryByText(/missing an immutable sales snapshot/),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "2026-10-01" },
  });
  rerender(<RevenueOverview section="sales" />);
  expect(screen.queryByText("Cumulative collection")).not.toBeInTheDocument();
  expect(screen.getByText("Total Recognized Sales")).toBeVisible();
  expect(screen.getByText(/missing an immutable sales snapshot/)).toBeVisible();
  expect(screen.getByLabelText("From")).toHaveValue("2026-10-01");
  expect(screen.queryByLabelText("Method")).not.toBeInTheDocument();
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(mocks.summary).toHaveBeenCalledTimes(1);
});

it("defaults Overview to this year and applies date presets with existing API filters", async () => {
  render(<RevenueOverview section="overview" />);
  await screen.findByText("Total Collected");
  expect(screen.getByRole("button", { name: "This Year" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByLabelText("Trend grouping")).toHaveValue("MONTH");
  expect(mocks.summary.mock.calls[0][0].from).toMatch(/-01-01$/);
  expect(screen.queryByText(/Manila time/)).not.toBeInTheDocument();
  expect(screen.getByLabelText("Source")).toHaveValue("ALL");
  expect(screen.getByLabelText("Method")).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Today" }));
  await waitFor(() => {
    const query = mocks.summary.mock.calls.at(-1)?.[0];
    expect(query.from).toBe(query.to);
  });
  fireEvent.click(screen.getByRole("button", { name: "Custom" }));
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "2026-10-01" },
  });
  fireEvent.change(screen.getByLabelText("To"), {
    target: { value: "2026-10-05" },
  });
  fireEvent.change(screen.getByLabelText("Source"), {
    target: { value: "BOOKING" },
  });
  fireEvent.change(screen.getByLabelText("Method"), {
    target: { value: "CASH" },
  });
  await screen.findByRole("button", { name: "Apply" });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() =>
    expect(mocks.summary).toHaveBeenLastCalledWith({
      from: "2026-10-01",
      to: "2026-10-05",
      source: "BOOKING",
      method: "CASH",
    }),
  );
});
it("shows weekly bars from daily data without sending unsupported API grouping", async () => {
  render(<RevenueOverview section="overview" />);
  await screen.findByText("Total Collected");
  fireEvent.change(screen.getByLabelText("Trend grouping"), {
    target: { value: "WEEK" },
  });
  await screen.findByRole("img", { name: /Weekly collections and refunds/ });
  expect(mocks.trends.mock.calls.at(-1)?.[0].groupBy).toBe("DAY");
  fireEvent.click(screen.getByText("View exact trend values"));
  expect(screen.getByText("Week of Sep 28, 2026")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Trend grouping"), {
    target: { value: "MONTH" },
  });
  await waitFor(() =>
    expect(mocks.trends.mock.calls.at(-1)?.[0].groupBy).toBe("MONTH"),
  );
});
it("explains an empty reporting period without showing a misleading chart", async () => {
  mocks.summary.mockResolvedValue({
    ...summary,
    totals: {
      moneyReceived: "0.00",
      refundsPaid: "0.00",
      netRevenue: "0.00",
      paymentCount: 0,
      refundCount: 0,
    },
  });
  mocks.trends.mockResolvedValue({ ...trends, data: [] });
  render(<RevenueOverview section="overview" />);
  await screen.findByText("No collections or refunds in this period");
  expect(screen.queryByRole("img")).not.toBeInTheDocument();
  expect(
    screen.getByText(
      "No collections or refunds to chart. Try a different reporting period.",
    ),
  ).toBeVisible();
});

it("keeps cumulative refund obligations distinct from period refunds and net collections", async () => {
  render(<RevenueOverview section="overview" />);
  await screen.findByText("Pending Guest Refunds");
  expect(
    screen.getByText("All-time net collected: \u20b112,000.00"),
  ).toBeVisible();
  expect(screen.getByText("\u20b1500.00")).toBeVisible();
  expect(
    screen.getByText("Approved refunds not yet recorded as fully paid."),
  ).toBeVisible();
  expect(
    screen.getByText(
      /Pending refunds cover all dates, sources, and payment methods/,
    ),
  ).toBeInTheDocument();
  expect(screen.getByText("Total Refunded")).toBeVisible();
});
it("preserves recognized service totals and separate cancellation fees in Sales Summary", async () => {
  render(<RevenueOverview section="sales" />);
  await screen.findByText("Total Recognized Sales");
  expect(screen.getByText("\u20b16,000.00")).toBeVisible();
  expect(screen.getAllByText("\u20b1500.00")).toHaveLength(2);
  expect(screen.getByText("Gross Booking Sales")).toBeVisible();
  expect(screen.getByText("\u20b15,500.00")).toBeVisible();
  expect(screen.getByText("Net Booking Sales")).toBeVisible();
  expect(screen.queryByText("\u20b16,500.00")).not.toBeInTheDocument();
  expect(screen.queryByText("Cumulative collection")).not.toBeInTheDocument();
  expect(screen.queryByText("Pending Guest Refunds")).not.toBeInTheDocument();
  expect(screen.getByText("Financial data notice")).toBeVisible();
  expect(screen.getByText(/missing an immutable sales snapshot/)).toBeVisible();
  expect(
    screen.queryByText("No completed sales in this period"),
  ).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Method")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "2026-10-01" },
  });
  fireEvent.change(screen.getByLabelText("To"), {
    target: { value: "2026-10-05" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() =>
    expect(mocks.sales).toHaveBeenLastCalledWith({
      from: "2026-10-01",
      to: "2026-10-05",
    }),
  );
});
it("shows an honest empty Sales Summary while preserving incomplete-data warnings", async () => {
  mocks.sales.mockResolvedValue({
    ...sales,
    completedSales: "0.00",
    bookingSales: "0.00",
    rentalSales: "0.00",
    retainedCancellationFees: "0.00",
    completedStayCount: 0,
    cancellationCount: 0,
    legacyCompletedStaysWithoutSnapshot: 0,
  });
  render(<RevenueOverview section="sales" />);
  await screen.findByText("No completed sales in this period");
  expect(screen.queryByText("Financial data notice")).not.toBeInTheDocument();
});

it("shares date presets with Sales Summary and resets to this year without collection filters", async () => {
  render(<RevenueOverview section="sales" />);
  await screen.findByText("Total Recognized Sales");
  expect(screen.getByRole("button", { name: "This Year" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.queryByLabelText("Source")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Method")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Today" }));
  await waitFor(() => {
    const query = mocks.sales.mock.calls.at(-1)?.[0];
    expect(query.from).toBe(query.to);
  });
  await screen.findByText("Total Recognized Sales");
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  await waitFor(() =>
    expect(mocks.sales.mock.calls.at(-1)?.[0].from).toMatch(/-01-01$/),
  );
  expect(screen.getByRole("button", { name: "This Year" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("links the unchanged outstanding-refund total directly to Refund Review for authorized staff", async () => {
  mocks.permissions = ["revenue:read", "payments:review"];
  render(<RevenueOverview section="overview" />);
  const button = await screen.findByRole("button", { name: "Review Refunds" });
  fireEvent.click(button);
  expect(mocks.push).toHaveBeenCalledWith("/payment-management?view=refunds");
  expect(screen.getByText("Needs Review")).toBeVisible();
  expect(screen.getByText("\u20b1500.00")).toBeVisible();
});

it("shows the exact zero refund amount with a neutral state and no review badge", async () => {
  mocks.summary.mockResolvedValue({
    ...summary,
    cumulative: { ...summary.cumulative, outstandingAgreedRefunds: "0.00" },
  });
  render(<RevenueOverview section="overview" />);
  await screen.findByText("No pending refunds");
  expect(
    within(
      screen.getByRole("region", { name: "Pending guest refunds" }),
    ).getByText("\u20b10.00"),
  ).toBeVisible();
  expect(screen.queryByText("Needs Review")).not.toBeInTheDocument();
  expect(screen.getByText("All-time outstanding")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Review Refunds" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "About pending guest refunds" }),
  ).toHaveAccessibleDescription(
    "Pending refunds cover all dates, sources, and payment methods, regardless of the selected report filters.",
  );
});
