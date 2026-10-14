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
import { PackageDetailView } from "@/app/catalog/packages/[slug]/package-detail-view";

const mocks = vi.hoisted(() => ({
  getPackage: vi.fn(),
  availability: vi.fn(),
  quote: vi.fn(),
  extras: vi.fn(),
  accounts: vi.fn(),
}));

vi.mock("@/lib/catalog/public-catalog-api", async (original) => ({
  ...(await original<typeof import("@/lib/catalog/public-catalog-api")>()),
  getPublicPackage: mocks.getPackage,
  getPublicPackageAvailability: mocks.availability,
  quotePublicReservation: mocks.quote,
}));
vi.mock("@/lib/booking-extras", async (original) => ({
  ...(await original<typeof import("@/lib/booking-extras")>()),
  listPublicBookingExtras: mocks.extras,
}));
vi.mock("@/lib/payment-accounts/payment-accounts-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/payment-accounts/payment-accounts-api")
  >()),
  listActivePaymentAccounts: mocks.accounts,
}));

const packageItem = {
  id: "package-1",
  name: "Day tour",
  slug: "day-tour",
  shortDescription: null,
  description: null,
  type: "DAY_TOUR",
  pricingMode: "PER_PERSON",
  basePrice: null,
  weekdayPricePerGuest: "1200.00",
  weekendPricePerGuest: "1400.00",
  includedGuests: null,
  maxGuests: 10,
  requirements: [],
  inclusions: [],
  images: [],
};

const quote = {
  package: {
    id: packageItem.id,
    name: packageItem.name,
    type: packageItem.type,
    pricingMode: packageItem.pricingMode,
  },
  stay: {
    startDate: "2026-10-20",
    endDate: "2026-10-20",
    guestCount: 1,
    numberOfNights: 0,
  },
  availability: {
    available: true,
    unavailableReasons: [],
    dayTourCapacity: null,
    accommodationCapacity: [],
  },
  pricing: {
    basePricePerNight: null,
    chargedEntranceGuestCount: 1,
    packageSubtotal: "0.00",
    entranceSubtotal: "1200.00",
    extrasSubtotal: "0.00",
    totalAmount: "1200.00",
  },
  extras: [],
  schedule: {
    checkInTime: "08:00",
    checkOutTime: "17:00",
    timezone: "Asia/Manila",
    scheduledCheckInAt: "2026-10-20T00:00:00.000Z",
    scheduledCheckOutAt: "2026-10-20T09:00:00.000Z",
  },
  payment: {
    fullPaymentRequired: false,
    fullAmount: "1200.00",
    downpaymentPercentage: 50,
    requiredAmount: "600.00",
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getPackage.mockResolvedValue(packageItem);
  mocks.availability.mockResolvedValue({
    ...quote.availability,
    package: {
      id: packageItem.id,
      slug: packageItem.slug,
      type: packageItem.type,
    },
    startDate: quote.stay.startDate,
    endDate: quote.stay.endDate,
    requestedGuests: 1,
  });
  mocks.quote.mockResolvedValue(quote);
  mocks.extras.mockResolvedValue([]);
  mocks.accounts.mockResolvedValue([]);
});
afterEach(cleanup);

describe("public package payment terms", () => {
  it("offers server-priced full and downpayment options", async () => {
    render(<PackageDetailView slug={packageItem.slug} />);
    await screen.findByRole("heading", { name: packageItem.name });
    fireEvent.change(screen.getByLabelText(/^Arrival date/), {
      target: { value: quote.stay.startDate },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Check availability and price" }),
    );
    await screen.findByText("Downpayment available: ₱600.00 (50%)");

    const paymentOption = screen.getByLabelText("Payment option");
    const amount = screen.getByDisplayValue("1200.00");
    expect(paymentOption).toHaveValue("FULL");
    expect(amount).toHaveValue("1200.00");
    expect(amount).toHaveAttribute("readonly");

    fireEvent.change(paymentOption, { target: { value: "DOWNPAYMENT" } });
    await waitFor(() => expect(amount).toHaveValue("600.00"));
    expect(
      screen.getByText("Required downpayment: ₱600.00"),
    ).toBeInTheDocument();

    fireEvent.change(paymentOption, { target: { value: "FULL" } });
    await waitFor(() => expect(amount).toHaveValue("1200.00"));
    expect(
      screen.getByText("Required full payment: ₱1,200.00"),
    ).toBeInTheDocument();
  });
});
