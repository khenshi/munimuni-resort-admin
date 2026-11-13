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
import { AccommodationSectionNav } from "@/app/(dashboard)/accommodations/components/accommodation-section-nav";
import { EquipmentSectionNav } from "@/app/(dashboard)/equipment/components/equipment-section-nav";
import {
  PaymentsView,
  PaymentManagementView,
} from "@/app/(dashboard)/payments/components/payments-view";
import { BookingsView } from "@/app/(dashboard)/bookings/components/bookings-view";

const mocks = vi.hoisted(() => ({
  query: "",
  push: vi.fn(),
  permissions: [
    "equipment:read",
    "rentals:read",
    "revenue:read",
    "payments:read",
    "payments:review",
    "reservations:review_requests",
  ],
  listBookings: vi.fn(),
  listProofs: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff-1", permissions: mocks.permissions } }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mocks.query),
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock(
  "@/app/(dashboard)/payments/components/booking-payment-review-view",
  () => ({ BookingPaymentReviewView: () => null }),
);
vi.mock("@/app/(dashboard)/payments/components/payment-ledger-table", () => ({
  PaymentLedgerView: () => <input aria-label="History draft" />,
}));
vi.mock("@/lib/bookings/bookings-api", () => ({
  listBookings: mocks.listBookings,
}));
vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: vi.fn(),
}));
vi.mock("@/lib/booking-payments/booking-payments-api", () => ({
  getStaffBookingPaymentRequest: vi.fn(),
}));
vi.mock("@/lib/payments/payment-submissions-api", () => ({
  listPaymentSubmissions: mocks.listProofs,
}));

vi.mock("@/app/(dashboard)/payments/components/refund-review-view", () => ({
  RefundReviewView: () => <p>Refund review queue</p>,
}));

beforeEach(() => {
  mocks.query = "";
  mocks.push.mockClear();
  mocks.permissions = [
    "equipment:read",
    "rentals:read",
    "revenue:read",
    "payments:read",
    "payments:review",
    "reservations:review_requests",
  ];
  mocks.listBookings.mockResolvedValue({
    data: [],
    pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
  });
  mocks.listProofs.mockResolvedValue({
    data: [],
    pagination: { total: 0, totalPages: 0 },
  });
});
afterEach(cleanup);

describe("neutral page navigation", () => {
  it("uses ten-row table paging without applying table pagination to the calendar", async () => {
    render(<BookingsView />);
    await screen.findByRole("navigation", { name: "Table pagination" });
    expect(mocks.listBookings).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, limit: 10 }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    await waitFor(() =>
      expect(mocks.listBookings).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, limit: 100 }),
      ),
    );
    expect(
      screen.queryByRole("navigation", { name: "Table pagination" }),
    ).not.toBeInTheDocument();
  });

  it("provides labelled month arrows and a current-month shortcut", () => {
    render(<BookingsView />);
    fireEvent.click(screen.getByRole("button", { name: "Calendar view" }));
    const navigation = screen.getByRole("group", {
      name: "Calendar month navigation",
    });
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const currentMonth = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    const format = new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "long",
    });
    expect(
      within(navigation).getByText(format.format(currentMonth)),
    ).toBeInTheDocument();
    fireEvent.click(
      within(navigation).getByRole("button", { name: "Previous month" }),
    );
    const previousMonth = new Date(
      Date.UTC(
        currentMonth.getUTCFullYear(),
        currentMonth.getUTCMonth() - 1,
        1,
      ),
    );
    expect(
      within(navigation).getByText(format.format(previousMonth)),
    ).toBeInTheDocument();
    fireEvent.click(
      within(navigation).getByRole("button", { name: "Next month" }),
    );
    expect(
      within(navigation).getByText(format.format(currentMonth)),
    ).toBeInTheDocument();
    fireEvent.click(
      within(navigation).getByRole("button", { name: "Next month" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "This month" }));
    expect(
      within(navigation).getByText(format.format(currentMonth)),
    ).toBeInTheDocument();
  });
  it("uses white active accommodation sections", () => {
    render(<AccommodationSectionNav active="units" />);
    expect(screen.getByRole("link", { name: "Physical units" })).toHaveClass(
      "bg-surface",
      "text-foreground",
      "shadow-sm",
    );
    expect(
      screen.getByRole("link", { name: "Physical units" }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Amenities" })).toHaveClass(
      "text-muted-foreground",
    );
    expect(screen.getByRole("navigation")).toHaveClass(
      "bg-background",
      "flex-wrap",
      "gap-1",
    );
  });

  it("preserves equipment permission gating and active section styling", () => {
    mocks.permissions = ["equipment:read", "rentals:read"];
    render(<EquipmentSectionNav active="types" />);
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(
      ["Rentals", "Types", "Assets"],
    );
    expect(screen.getByRole("link", { name: "Types" })).toHaveClass(
      "bg-surface",
      "text-foreground",
      "shadow-sm",
    );
    expect(screen.getByRole("link", { name: "Assets" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Rentals" })).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Categories" }),
    ).not.toBeInTheDocument();
  });

  it("updates payment selection with white active styling", () => {
    render(<PaymentManagementView />);
    const review = screen.getByRole("button", { name: /New booking review/ });
    const ledger = screen.getByRole("button", {
      name: /Remaining balance review/,
    });
    expect(review).toHaveClass("bg-surface", "text-foreground", "shadow-sm");
    fireEvent.click(ledger);
    expect(ledger).toHaveClass("bg-surface", "text-foreground", "shadow-sm");
    expect(ledger).toHaveAttribute("aria-pressed", "true");
    expect(review).toHaveClass("text-muted-foreground");
    expect(review).not.toHaveClass("bg-surface");
    expect(
      screen.getByRole("button", { name: /Refund Review/ }),
    ).toBeInTheDocument();
  });

  it("keeps scoped payment history available to payment readers without revenue access", () => {
    mocks.permissions = ["payments:read"];
    render(<PaymentsView />);
    expect(screen.getByPlaceholderText("Reservation UUID")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Payment ledger" }),
    ).not.toBeInTheDocument();
  });

  it("keeps scoped history selectable for payment reviewers without revenue access", () => {
    mocks.permissions = ["payments:read", "payments:review"];
    render(<PaymentsView />);
    expect(
      screen.queryByRole("button", { name: /New booking review/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText("Reservation UUID")).toBeInTheDocument();
  });

  it("matches reservation view switches to the neutral container and white selection", () => {
    render(<BookingsView />);
    const list = screen.getByRole("button", { name: "List view" });
    const calendar = screen.getByRole("button", { name: "Calendar view" });
    expect(screen.getByRole("group", { name: "Reservation view" })).toHaveClass(
      "bg-background",
      "flex-wrap",
      "gap-1",
    );
    expect(list).toHaveClass("bg-surface", "text-foreground", "shadow-sm");
    fireEvent.click(calendar);
    expect(calendar).toHaveClass("bg-surface", "text-foreground", "shadow-sm");
    expect(calendar).toHaveAttribute("aria-pressed", "true");
    expect(list).not.toHaveClass("bg-surface");
  });
});

it("offers three financial report views and retains transaction history state", () => {
  render(<PaymentsView />);
  expect(
    screen.getByRole("heading", { name: "Financial Reports" }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Overview" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "Sales Summary" }));
  expect(screen.getByRole("button", { name: "Sales Summary" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "Transaction History" }));
  expect(
    screen.getByRole("button", { name: "Transaction History" }),
  ).toHaveAttribute("aria-pressed", "true");
  fireEvent.change(screen.getByLabelText("History draft"), {
    target: { value: "Saved history state" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Overview" }));
  expect(screen.getByLabelText("History draft")).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Transaction History" }));
  expect(screen.getByLabelText("History draft")).toHaveValue(
    "Saved history state",
  );
});

it("opens refund review from its URL and follows forward/back query changes", async () => {
  mocks.query = "view=refunds";
  const { rerender } = render(<PaymentManagementView />);
  expect(screen.getByText("Refund review queue")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /New booking review/ }));
  expect(mocks.push).toHaveBeenLastCalledWith(
    "/payment-management?view=booking-requests",
  );
  mocks.query = "view=booking-requests";
  rerender(<PaymentManagementView />);
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: /New booking review/ }),
    ).toHaveAttribute("aria-pressed", "true"),
  );
  mocks.query = "view=refunds";
  rerender(<PaymentManagementView />);
  await waitFor(() =>
    expect(screen.getByText("Refund review queue")).toBeVisible(),
  );
});
