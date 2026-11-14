import { ApiRequestError } from "@/lib/api";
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
import { ReservationAmendmentDialog } from "@/app/(dashboard)/bookings/components/reservation-amendment-dialog";

const mocks = vi.hoisted(() => ({
  amend: vi.fn(),
  extras: vi.fn(),
  getReservation: vi.fn(),
  packages: vi.fn(),
  preview: vi.fn(),
}));

vi.mock("@/lib/booking-changes", () => ({
  amendReservation: mocks.amend,
  previewBookingChange: mocks.preview,
}));

vi.mock("@/lib/booking-extras", () => ({
  listPublicBookingExtras: mocks.extras,
}));

vi.mock("@/lib/catalog/public-catalog-api", () => ({
  formatPackagePrice: (value: string) => `₱${value} per package`,
  listPublicPackages: mocks.packages,
}));

vi.mock("@/lib/reservations/reservations-api", () => ({
  getReservation: mocks.getReservation,
}));

const reservation = {
  id: "booking-1",
  bookingReference: "MUNI-AMEND-TEST",
  bookingType: "ADVANCE_RESERVATION",
  bookingVersion: 4,
  package: {
    id: "package-1",
    name: "Garden overnight",
    type: "OVERNIGHT",
  },
  stay: {
    startDate: "2026-10-20",
    endDate: "2026-10-22",
    guestCount: 2,
  },
  contact: {
    firstName: "Ana",
    lastName: "Santos",
    email: "ana@example.com",
    phone: "09171234567",
  },
  specialRequests: "Late arrival",
  pricing: {},
  extras: [],
} as never;

const packageItem = {
  id: "package-1",
  name: "Garden overnight",
  type: "OVERNIGHT",
  pricingMode: "FIXED",
  basePrice: "5000.00",
  includedGuests: 2,
  maxGuests: 8,
  requirements: [],
  inclusions: [],
  images: [],
};

const dayPackageItem = {
  id: "day-package-1",
  name: "Basic day tour",
  type: "DAY_TOUR",
  pricingMode: "PER_PERSON",
  basePrice: "300.00",
  includedGuests: null,
  maxGuests: null,
  requirements: [],
  inclusions: [],
  images: [],
};

const previewResponse = {
  previewToken: "p".repeat(64),
  expiresAt: "2026-10-14T02:05:00.000Z",
  bookingVersion: 4,
  kind: "AMENDMENT",
  proposal: null,
  feeQuote: {
    version: 2,
    configuredFee: "200.00",
    appliedFee: "200.00",
    refundableBeforeFee: "1000.00",
    revisedCharges: "5200.00",
    revisedPayable: "5200.00",
    netRefund: "0.00",
    balanceDue: "200.00",
    availablePayments: "5000.00",
    paymentOption: "FULL",
    depositPercentage: null,
    proposedDownpayment: "0.00",
    requiredPayment: "200.00",
    paymentShortfall: "200.00",
    fullPaymentAmount: "5200.00",
    acceptedPaymentAmounts: ["200.00", "5200.00"],
  },
  maximumRefund: "0.00",
  balanceDue: "200.00",
  paymentOption: "FULL",
  depositPercentage: null,
  requiredPayment: "200.00",
  paymentShortfall: "200.00",
  fullPaymentAmount: "5200.00",
  acceptedPaymentAmounts: ["200.00", "5200.00"],
  refundTimingOptions: [],
  refundTiming: null,
  submissionEligibility: {
    canSubmit: true,
    reason: "OPEN",
    cutoffAt: "2026-10-18T02:00:00.000Z",
    serverNow: "2026-10-14T02:00:00.000Z",
  },
};

beforeEach(() => {
  mocks.amend.mockReset().mockResolvedValue({ id: "change-1" });
  mocks.extras.mockReset().mockResolvedValue([]);
  mocks.getReservation.mockReset().mockResolvedValue(reservation);
  mocks.packages.mockReset().mockResolvedValue({
    data: [packageItem, dayPackageItem],
    pagination: { page: 1, limit: 100, total: 2, totalPages: 1 },
  });
  mocks.preview.mockReset().mockResolvedValue(previewResponse);
});

afterEach(cleanup);

describe("ReservationAmendmentDialog", () => {
  it("shows and blocks an overnight departure before arrival", async () => {
    render(
      <ReservationAmendmentDialog
        reservation={reservation}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />,
    );

    const arrival = await screen.findByLabelText(/^Arrival/);
    const departure = await screen.findByLabelText(/^Departure/);
    await waitFor(() => expect(arrival).toBeEnabled());
    fireEvent.change(arrival, { target: { value: "2026-10-21" } });
    fireEvent.change(departure, { target: { value: "2026-10-19" } });

    expect(departure).toHaveAttribute("min", "2026-10-22");
    expect(
      screen.getByText("Departure date cannot be before arrival date."),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Preview amendment" }));

    expect(mocks.preview).not.toHaveBeenCalled();
    expect(
      screen
        .getAllByRole("alert")
        .some((node) =>
          node.textContent?.includes(
            "Departure date cannot be before arrival date.",
          ),
        ),
    ).toBe(true);
  });

  it("keeps the voucher after a conflict and requires another preview", async () => {
    mocks.preview.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        message: "Voucher unavailable",
        body: {
          statusCode: 409,
          message: "Voucher unavailable",
          code: "VOUCHER_UNAVAILABLE",
        },
      }),
    );
    render(
      <ReservationAmendmentDialog
        reservation={reservation}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />,
    );
    const code = screen.getByLabelText("Voucher code");
    fireEvent.change(code, { target: { value: "stay10" } });
    fireEvent.click(
      await screen.findByRole("button", { name: /Apply voucher/ }),
    );
    await screen.findByText(/Voucher code is unavailable/);
    expect(code).toHaveValue("STAY10");
    expect(mocks.amend).not.toHaveBeenCalled();
    expect(mocks.preview).toHaveBeenCalledWith(
      "booking-1",
      expect.objectContaining({
        details: expect.objectContaining({ voucherCode: "STAY10" }),
      }),
    );
  });

  it("caps counts above the package maximum and explains extra included guests", async () => {
    render(
      <ReservationAmendmentDialog
        reservation={reservation}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />,
    );

    const guestCount = await screen.findByRole("spinbutton", {
      name: "Guests",
    });
    const preview = await screen.findByRole("button", {
      name: "Preview amendment",
    });

    fireEvent.change(guestCount, { target: { value: "9" } });
    expect(guestCount).toHaveValue(8);
    expect(preview).not.toBeDisabled();

    fireEvent.change(guestCount, { target: { value: "4" } });
    expect(
      screen.getByText(
        "This package includes 2 guests. Additional guests will be priced in the server quote, up to 8 guests total.",
      ),
    ).toBeVisible();
    expect(preview).not.toBeDisabled();
  });

  it("caps a high day-tour count when an overnight package is selected", async () => {
    render(
      <ReservationAmendmentDialog
        reservation={reservation}
        onClose={vi.fn()}
        onUpdated={vi.fn()}
      />,
    );

    const guestCount = await screen.findByRole("spinbutton", {
      name: "Guests",
    });
    fireEvent.click(screen.getByRole("button", { name: "Day tour" }));

    const packagePicker = screen.getByRole("combobox", { name: "Package" });
    fireEvent.click(packagePicker);
    fireEvent.click(
      await screen.findByRole("option", { name: /Basic day tour/i }),
    );
    fireEvent.change(guestCount, { target: { value: "17" } });
    expect(guestCount).toHaveValue(17);

    fireEvent.click(screen.getByRole("button", { name: "Overnight" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Package" }));
    fireEvent.click(
      await screen.findByRole("option", { name: /Garden overnight/i }),
    );
    expect(guestCount).toHaveValue(8);
  });

  it("previews and submits against the exact server quote", async () => {
    const onClose = vi.fn();
    const onUpdated = vi.fn();
    const onNotice = vi.fn();
    mocks.amend.mockResolvedValueOnce({
      id: "change-1",
      status: "AWAITING_PAYMENT",
    });
    render(
      <ReservationAmendmentDialog
        reservation={reservation}
        onClose={onClose}
        onUpdated={onUpdated}
        onNotice={onNotice}
      />,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Preview amendment" }),
    );
    await waitFor(() =>
      expect(mocks.preview).toHaveBeenCalledWith("booking-1", {
        kind: "AMENDMENT",
        paymentOption: "DOWNPAYMENT",
        details: {
          packageId: "package-1",
          startDate: "2026-10-20",
          endDate: "2026-10-22",
          guestCount: 2,
          firstName: "Ana",
          lastName: "Santos",
          email: "ana@example.com",
          phone: "09171234567",
          specialRequests: "Late arrival",
          voucherCode: null,
          selectedExtras: [],
        },
      }),
    );
    expect(await screen.findByText("Server amendment quote")).toBeVisible();

    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Approved updated dates" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "Your booking dates were updated." } },
    );
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Submit amendment" }));

    await waitFor(() =>
      expect(mocks.amend).toHaveBeenCalledWith("booking-1", {
        previewToken: "p".repeat(64),
        internalReason: "Approved updated dates",
        guestMessage: "Your booking dates were updated.",
        agreedRefundAmount: "0.00",
        idempotencyKey: expect.any(String),
      }),
    );
    expect(onUpdated).toHaveBeenCalledWith(reservation);
    expect(onNotice).toHaveBeenCalledWith(
      "Amendment recorded and awaiting payment. The original booking remains unchanged until payment is approved.",
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("requires and submits refund timing for a cheaper amendment", async () => {
    const onClose = vi.fn();
    const onUpdated = vi.fn();
    const onNotice = vi.fn();
    mocks.amend.mockResolvedValueOnce({
      id: "change-1",
      status: "APPROVED",
    });
    mocks.preview.mockResolvedValueOnce({
      ...previewResponse,
      feeQuote: {
        ...previewResponse.feeQuote,
        netRefund: "10500.00",
      },
      maximumRefund: "10500.00",
      refundTimingOptions: ["NOW", "CHECK_IN_DAY"],
    });
    render(
      <ReservationAmendmentDialog
        reservation={reservation}
        onClose={onClose}
        onUpdated={onUpdated}
        onNotice={onNotice}
      />,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Preview amendment" }),
    );
    await screen.findByText("Server amendment quote");
    const submit = screen.getByRole("button", { name: "Submit amendment" });
    expect(
      screen.getByRole("combobox", { name: "Refund timing" }),
    ).toBeVisible();
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByRole("textbox", { name: "Internal reason" }), {
      target: { value: "Approved cheaper package" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: "Guest-facing message" }),
      { target: { value: "Your booking was changed to the cheaper package." } },
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Refund timing" }), {
      target: { value: "CHECK_IN_DAY" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(submit);

    await waitFor(() =>
      expect(mocks.amend).toHaveBeenCalledWith("booking-1", {
        previewToken: "p".repeat(64),
        internalReason: "Approved cheaper package",
        guestMessage: "Your booking was changed to the cheaper package.",
        agreedRefundAmount: "10500.00",
        idempotencyKey: expect.any(String),
        refundTiming: "CHECK_IN_DAY",
      }),
    );
    expect(onNotice).not.toHaveBeenCalled();
    expect(onUpdated).toHaveBeenCalledWith(reservation);
    expect(onClose).toHaveBeenCalled();
  });
});
