// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PackageDetailView } from "@/app/catalog/packages/[slug]/package-detail-view";

const mocks = vi.hoisted(() => ({
  getPackage: vi.fn(),
  availability: vi.fn(),
  quote: vi.fn(),
  extras: vi.fn(),
  accounts: vi.fn(),
  createHold: vi.fn(),
  getHold: vi.fn(),
  proof: vi.fn(),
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
vi.mock("@/lib/checkout-holds/checkout-holds-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/checkout-holds/checkout-holds-api")
  >()),
  createCheckoutHold: mocks.createHold,
  getCheckoutHold: mocks.getHold,
}));

vi.mock("@/lib/booking-payments/booking-payments-api", async (original) => ({
  ...(await original<
    typeof import("@/lib/booking-payments/booking-payments-api")
  >()),
  submitBookingPaymentRequest: mocks.proof,
}));
const packageItem = {
  id: "package-1",
  name: "Day tour",
  slug: "day-tour",
  shortDescription: null,
  description: null,
  type: "DAY_TOUR",
  pricingMode: "PER_PERSON",
  basePrice: "1200.00",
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
    startDate: "2026-11-20",
    endDate: "2026-11-20",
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
    scheduledCheckInAt: "2026-11-20T00:00:00.000Z",
    scheduledCheckOutAt: "2026-11-20T09:00:00.000Z",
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
  sessionStorage.clear();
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
  mocks.createHold.mockResolvedValue({
    reference: "HOLD-0123456789ABCDEF",
    status: "ACTIVE",
    expiresAt: "2099-10-20T00:10:00.000Z",
    totalAmount: "1200.00",
    paymentOption: "DOWNPAYMENT",
    downpaymentPercentage: 50,
    requiredInitialAmount: "600.00",
    inventoryHeld: true,
    booking: {
      package: {
        id: packageItem.id,
        name: packageItem.name,
      },
      stay: {
        startDate: quote.stay.startDate,
        endDate: quote.stay.endDate,
        guestCount: 1,
      },
      contact: { firstName: "Maria", lastName: "Santos" },
    },
  });
});
afterEach(cleanup);

describe("public package payment terms", () => {
  it.each(["AMOUNT_MISMATCH", "PAYMENT_WINDOW_EXPIRED"])(
    "requires a fresh quote after %s without retrying the proof",
    async (code) => {
      mocks.getHold.mockImplementation(
        () => mocks.createHold.mock.results[0].value,
      );
      mocks.proof.mockResolvedValue({
        reference: "PAYREQ-0123456789ABCDEF",
        status: "REJECTED",
        inventoryHeld: false,
        rejectionCode: code,
        amount: "600.00",
        requiredInitialAmount: "600.00",
        totalAmount: "1200.00",
        paymentOption: "DOWNPAYMENT",
        downpaymentPercentage: 50,
      });
      render(<PackageDetailView slug={packageItem.slug} />);
      await screen.findByRole("heading", { name: packageItem.name });
      fireEvent.change(screen.getByLabelText(/^Arrival date/), {
        target: { value: quote.stay.startDate },
      });
      fireEvent.click(
        screen.getByRole("button", { name: "Check availability and price" }),
      );
      await screen.findByText("Start your payment window");
      for (const [label, value] of [
        [/First name/, "Maria"],
        [/Last name/, "Santos"],
        [/Email/, "maria@example.com"],
        [/Phone/, "+639171234567"],
      ] as const)
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
      fireEvent.click(
        screen.getByRole("button", { name: "Start payment window" }),
      );
      await screen.findByText("Payment window active");
      fireEvent.change(screen.getByLabelText(/^Payment reference/), {
        target: { value: "REF123" },
      });
      fireEvent.change(screen.getByLabelText(/^Private payment proof/), {
        target: {
          files: [new File(["proof"], "proof.png", { type: "image/png" })],
        },
      });
      fireEvent.submit(
        screen
          .getByRole("button", { name: "Submit for payment review" })
          .closest("form")!,
      );
      await screen.findByText("Payment request rejected");
      expect(mocks.proof).toHaveBeenCalledTimes(1);
      fireEvent.click(
        screen.getByRole("button", { name: "Request a fresh quote" }),
      );
      expect(
        screen.queryByText("Start your payment window"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Submit for payment review" }),
      ).not.toBeInTheDocument();
      expect(mocks.proof).toHaveBeenCalledTimes(1);
    },
  );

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
    expect(paymentOption).toHaveValue("FULL");
    expect(screen.queryByDisplayValue("1200.00")).not.toBeInTheDocument();

    fireEvent.change(paymentOption, { target: { value: "DOWNPAYMENT" } });
    expect(paymentOption).toHaveValue("DOWNPAYMENT");

    fireEvent.change(paymentOption, { target: { value: "FULL" } });
    expect(paymentOption).toHaveValue("FULL");
  });

  it("creates one hold before showing the exact required amount", async () => {
    render(<PackageDetailView slug={packageItem.slug} />);
    await screen.findByRole("heading", { name: packageItem.name });
    fireEvent.change(screen.getByLabelText(/^Arrival date/), {
      target: { value: quote.stay.startDate },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Check availability and price" }),
    );
    await screen.findByText("Start your payment window");
    fireEvent.change(screen.getByLabelText(/First name/), {
      target: { value: "Maria" },
    });
    fireEvent.change(screen.getByLabelText(/Last name/), {
      target: { value: "Santos" },
    });
    fireEvent.change(screen.getByLabelText(/Email/), {
      target: { value: "maria@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Phone/), {
      target: { value: "+639171234567" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Start payment window" }),
    );
    await screen.findByText("Payment window active");
    expect(mocks.createHold).toHaveBeenCalledWith(
      expect.objectContaining({
        packageId: packageItem.id,
        paymentOption: "FULL",
        firstName: "Maria",
        lastName: "Santos",
      }),
    );
    expect(screen.getByDisplayValue("600.00")).toHaveAttribute("readonly");
    expect(screen.getByText("Submit exactly ₱600.00.")).toBeInTheDocument();
  });
});
