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
import {
  CreateBookingButton,
  CreateBookingDialog,
} from "@/app/(dashboard)/bookings/components/create-booking-dialog";
import { ApiRequestError } from "@/lib/api";

const mocks = vi.hoisted(() => ({
  permissions: ["reservations:create", "payments:create"],
  today: "2026-10-09",
  list: vi.fn(),
  listExtras: vi.fn(),
  quote: vi.fn(),
  availability: vi.fn(),
  staffHold: vi.fn(),
  staffComplete: vi.fn(),
  listActiveAccounts: vi.fn(),
  walkIn: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff", permissions: mocks.permissions } }),
}));
vi.mock("@/lib/catalog/public-catalog-api", async (original) => ({
  ...(await original<typeof import("@/lib/catalog/public-catalog-api")>()),
  listPublicPackages: mocks.list,
  quotePublicReservation: mocks.quote,
  getPublicPackageAvailability: mocks.availability,
}));
vi.mock("@/lib/booking-extras", async (original) => ({
  ...(await original<typeof import("@/lib/booking-extras")>()),
  listPublicBookingExtras: mocks.listExtras,
}));
vi.mock("@/lib/reservations/create-booking", async (original) => ({
  ...(await original<typeof import("@/lib/reservations/create-booking")>()),
  manilaBookingToday: () => mocks.today,
  createWalkInBooking: mocks.walkIn,
  bookingFileFingerprint: async (file: File | null) =>
    file ? { digest: file.name } : null,
}));
vi.mock("@/lib/checkout-holds/staff-checkout-holds-api", () => ({
  createStaffCheckoutHold: mocks.staffHold,
  completeStaffCheckoutHold: mocks.staffComplete,
  getStaffCheckoutHold: vi.fn(),
}));
vi.mock("@/lib/payment-accounts/payment-accounts-api", () => ({
  listActivePaymentAccounts: mocks.listActiveAccounts,
  listActiveStaffPaymentAccounts: mocks.listActiveAccounts,
}));

const packageItem = {
  id: "package-1",
  slug: "day-tour",
  name: "Day tour",
  type: "DAY_TOUR",
};
const extra = {
  id: "extra-1",
  name: "Pool towel",
  slug: "pool-towel",
  description: "One towel per item.",
  applicablePackageTypes: ["DAY_TOUR"],
  pricingMode: "PER_QUANTITY",
  price: "100.00",
  maxQuantity: 3,
  effect: "NONE",
  earlyCheckInTime: null,
};
const quote = {
  package: packageItem,
  stay: {
    startDate: "2026-10-09",
    endDate: "2026-10-09",
    guestCount: 1,
    numberOfNights: 0,
  },
  pricing: {
    packageSubtotal: "0.00",
    entranceSubtotal: "1200.00",
    extrasSubtotal: "200.00",
    totalAmount: "1200.00",
  },
  extras: [
    {
      id: "extra-1",
      name: "Pool towel",
      pricingMode: "PER_QUANTITY",
      unitPrice: "100.00",
      quantity: 2,
      subtotal: "200.00",
      effect: "NONE",
      earlyCheckInTime: null,
    },
  ],
  schedule: {
    checkInTime: "08:00",
    checkOutTime: "17:00",
  },
  availability: { available: true, unavailableReasons: [] },
  payment: { fullPaymentRequired: false, requiredAmount: "600.00" },
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.permissions = ["reservations:create", "payments:create"];
  mocks.today = "2026-10-09";
  mocks.list.mockResolvedValue({
    data: [packageItem],
    pagination: { totalPages: 1 },
  });
  mocks.listExtras.mockResolvedValue([extra]);
  mocks.quote.mockResolvedValue(quote);
  mocks.availability.mockResolvedValue({ available: true });
  mocks.staffHold.mockResolvedValue({
    booking: { pricing: quote.pricing, extras: quote.extras },
    reference: "STAFF-HOLD-AAAAAAAAAAAAAAAA",
    status: "ACTIVE",
    expiresAt: "2099-01-01T00:10:00.000Z",
    totalAmount: "1200.00",
    paymentOption: "DOWNPAYMENT",
    downpaymentPercentage: 50,
    requiredInitialAmount: "600.00",
    inventoryHeld: true,
  });
  mocks.listActiveAccounts.mockResolvedValue([
    {
      id: "account-1",
      institution: "BPI",
      method: "BANK_TRANSFER",
      accountName: "Muni Muni Resort",
      accountNumber: "09171234567",
      instructions: null,
      position: 1,
      qr: null,
      isActive: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ]);
  mocks.walkIn.mockResolvedValue({
    id: "booking-1",
    bookingReference: "MUNI-TEST",
    status: "CONFIRMED",
    bookingType: "WALK_IN",
  });
  mocks.staffComplete.mockResolvedValue({
    reservation: {
      id: "booking-1",
      bookingReference: "MUNI-TEST",
      status: "CONFIRMED",
      bookingType: "ADVANCE_RESERVATION",
    },
  });
});
afterEach(cleanup);
async function chooseStay(walkIn = false) {
  if (walkIn)
    fireEvent.click(screen.getByRole("button", { name: /Walk-in today/ }));
  fireEvent.click(screen.getByRole("button", { name: "Day tour" }));
  await waitFor(() => expect(screen.getByLabelText(/^Arrival/)).toBeEnabled());
  if (!walkIn)
    fireEvent.change(screen.getByLabelText(/^Arrival/), {
      target: { value: "2026-10-09" },
    });
}
async function nextStep(walkIn = true) {
  await chooseStay(walkIn);
  await screen.findByRole("option", { name: /Day tour/ });
  fireEvent.click(screen.getByRole("option", { name: /Day tour/ }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByLabelText(/^First name/);
  fireEvent.change(screen.getByLabelText(/^First name/), {
    target: { value: "Ana" },
  });
  fireEvent.change(screen.getByLabelText(/^Last name/), {
    target: { value: "Guest" },
  });
  fireEvent.change(screen.getByLabelText(/^Phone/), {
    target: { value: "+639171234567" },
  });
}
describe("staff booking creation", () => {
  it("can open directly in walk-in mode", () => {
    render(
      <CreateBookingDialog
        initialMode="walk-in"
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: /Walk-in today/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: /Phone \/ advance booking/ }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("opens the shared modal in fixed walk-in mode", async () => {
    render(
      <CreateBookingButton
        label="Walk-in"
        initialMode="walk-in"
        fixedMode="walk-in"
        onCreated={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Walk-in" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Booking type" }),
    ).not.toBeInTheDocument();
  });

  it("renders a fixed walk-in form inline without a dialog", () => {
    render(
      <CreateBookingDialog
        initialMode="walk-in"
        fixedMode="walk-in"
        presentation="inline"
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Create a walk-in booking" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Booking type" }),
    ).not.toBeInTheDocument();
  });

  it("filters letters from the main guest phone input", async () => {
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep();
    const phone = screen.getByLabelText(/^Phone/);
    fireEvent.change(phone, { target: { value: "+63917abc123" } });
    expect(phone).toHaveValue("+63917123");
  });
  it("limits the main guest phone input to 30 characters", async () => {
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep();
    const phone = screen.getByLabelText(/^Phone/);
    fireEvent.change(phone, {
      target: { value: "999999999999999999999999999999999999" },
    });
    expect(phone).toHaveValue("999999999999999999999999999999");
    expect(phone).toHaveAttribute("maxLength", "30");
  });
  it("accepts a formatted Philippine phone number", async () => {
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep(true);
    fireEvent.change(screen.getByLabelText(/^Phone/), {
      target: { value: "+63 917 123 4567" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() => expect(mocks.walkIn).toHaveBeenCalledOnce());
  });
  it("requires a Philippine phone number before creating a booking", async () => {
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep(true);
    fireEvent.change(screen.getByLabelText(/^Phone/), {
      target: { value: "+14155552671" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    expect(
      await screen.findByText(
        "Enter a valid Philippine phone number, such as 0917 123 4567 or +63 917 123 4567.",
      ),
    ).toBeInTheDocument();
    expect(mocks.walkIn).not.toHaveBeenCalled();
  });
  it("invalidates a voucher quote until its replacement resolves", async () => {
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await chooseStay(true);
    fireEvent.click(await screen.findByRole("option", { name: /Day tour/ }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled(),
    );
    let finish!: (value: typeof quote) => void;
    mocks.quote.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    fireEvent.change(screen.getByLabelText("Voucher code"), {
      target: { value: "stay10" },
    });
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    await waitFor(() =>
      expect(mocks.quote).toHaveBeenLastCalledWith(
        expect.objectContaining({ voucherCode: "STAY10" }),
        expect.any(AbortSignal),
      ),
    );
    finish(quote);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText(/^First name/), {
      target: { value: "Ana" },
    });
    fireEvent.change(screen.getByLabelText(/^Last name/), {
      target: { value: "Guest" },
    });
    fireEvent.change(screen.getByLabelText(/^Phone/), {
      target: { value: "+639171234567" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() =>
      expect(mocks.walkIn).toHaveBeenCalledWith(
        expect.objectContaining({
          voucherCode: "STAY10",
          amount: quote.pricing.totalAmount,
        }),
      ),
    );
  });

  it("automatically checks availability and waits for availability and pricing", async () => {
    let finishAvailability!: (value: { available: boolean }) => void;
    let finishQuote!: (value: typeof quote) => void;
    mocks.availability.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishAvailability = resolve;
        }),
    );
    mocks.quote.mockImplementation(
      () =>
        new Promise((resolve) => {
          finishQuote = resolve;
        }),
    );
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    expect(screen.getByLabelText(/^Arrival/)).toBeDisabled();
    await chooseStay();
    await waitFor(() => expect(mocks.availability).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Finding available packages…")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    finishAvailability({ available: true });
    fireEvent.click(await screen.findByRole("option", { name: /Day tour/ }));
    await waitFor(() => expect(mocks.quote).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    finishQuote(quote);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled(),
    );
    expect(
      screen.queryByRole("button", { name: /Check availability/ }),
    ).not.toBeInTheDocument();
  });
  it("checks only overnight packages once both dates are entered", async () => {
    const overnight = {
      ...packageItem,
      id: "overnight-1",
      slug: "overnight",
      name: "Family overnight",
      type: "OVERNIGHT",
    };
    mocks.list.mockResolvedValue({
      data: [packageItem, overnight],
      pagination: { totalPages: 1 },
    });
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Overnight" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Arrival/)).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText(/^Arrival/), {
      target: { value: "2026-10-10" },
    });
    expect(mocks.availability).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Guests/), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText(/^Departure/), {
      target: { value: "2026-10-12" },
    });
    await screen.findByRole("option", { name: /Family overnight/ });
    expect(mocks.availability).toHaveBeenCalledExactlyOnceWith(
      "overnight",
      { startDate: "2026-10-10", endDate: "2026-10-12", guestCount: 4 },
      expect.any(AbortSignal),
    );
    expect(
      screen.queryByRole("option", { name: /Day tour/ }),
    ).not.toBeInTheDocument();
    expect(mocks.quote).not.toHaveBeenCalled();
  });
  it("shows an error and blocks an overnight departure before arrival", async () => {
    const overnight = {
      ...packageItem,
      id: "overnight-1",
      slug: "overnight",
      name: "Family overnight",
      type: "OVERNIGHT",
    };
    mocks.list.mockResolvedValue({
      data: [overnight],
      pagination: { totalPages: 1 },
    });
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Overnight" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Arrival/)).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText(/^Arrival/), {
      target: { value: "2026-10-10" },
    });
    const departure = screen.getByLabelText(/^Departure/);
    expect(departure).toHaveAttribute("min", "2026-10-11");
    fireEvent.change(departure, { target: { value: "2026-10-08" } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Departure date cannot be before arrival date.",
    );
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(mocks.availability).not.toHaveBeenCalled();
  });
  it("ignores an older availability response after dates change", async () => {
    let finishOld!: (value: { available: boolean }) => void;
    mocks.availability.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishOld = resolve;
        }),
    );
    mocks.availability.mockResolvedValue({ available: false });
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await chooseStay();
    await waitFor(() => expect(mocks.availability).toHaveBeenCalledTimes(1));
    const oldSignal = mocks.availability.mock.calls[0][2] as AbortSignal;
    fireEvent.change(screen.getByLabelText(/^Arrival/), {
      target: { value: "2026-10-10" },
    });
    await screen.findByText(/No available day tour packages/);
    expect(oldSignal.aborted).toBe(true);
    finishOld({ available: true });
    await waitFor(() =>
      expect(screen.queryByRole("option")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(mocks.quote).not.toHaveBeenCalled();
  });
  it("identifies quote failures and retains a support reference without exposing server details", async () => {
    mocks.availability.mockRejectedValue(
      new ApiRequestError({
        status: 500,
        message: "Prisma database failure",
        requestId: "request-quote-1",
      }),
    );
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await chooseStay();
    await screen.findByText(
      "Availability could not be checked. Try again shortly.",
    );
    expect(screen.getByText("Reference: request-quote-1")).toBeInTheDocument();
    expect(screen.queryByText(/Prisma/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(screen.queryByLabelText(/^First name/)).not.toBeInTheDocument();
  });
  it("requires both creation permissions", () => {
    mocks.permissions = ["reservations:create"];
    render(<CreateBookingButton onCreated={vi.fn()} />);
    expect(
      screen.queryByRole("button", { name: "Create booking" }),
    ).not.toBeInTheDocument();
  });
  it("creates a full-payment cash walk-in without email or proof and opens the returned booking", async () => {
    const created = vi.fn();
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={created} />);
    await chooseStay(true);
    await screen.findByRole("checkbox", { name: "Add Pool towel" });
    fireEvent.click(screen.getByRole("checkbox", { name: "Add Pool towel" }));
    fireEvent.change(
      screen.getByRole("spinbutton", { name: /Pool towel quantity/ }),
      {
        target: { value: "2" },
      },
    );
    await screen.findByRole("option", { name: /Day tour/ });
    fireEvent.click(screen.getByRole("option", { name: /Day tour/ }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByLabelText(/^First name/);
    expect(screen.getByText("Extras subtotal")).toBeInTheDocument();
    expect(screen.getByText(/Pool towel · 2 ×/)).toBeInTheDocument();
    expect(screen.getByText(/Check-in/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^First name/), {
      target: { value: "Ana" },
    });
    fireEvent.change(screen.getByLabelText(/^Last name/), {
      target: { value: "Guest" },
    });
    fireEvent.change(screen.getByLabelText(/^Phone/), {
      target: { value: "+639171234567" },
    });
    expect(screen.getByLabelText(/^Email \(optional\)/)).not.toBeRequired();
    expect(screen.queryByLabelText(/Payment proof/)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        /Register guests and check them in after creating the booking\./,
      ),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() =>
      expect(created).toHaveBeenCalledWith(
        expect.objectContaining({ bookingType: "WALK_IN" }),
      ),
    );
    expect(mocks.walkIn).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: "1200.00",
        method: "CASH",
        email: "",
        startDate: "2026-10-09",
        selectedExtras: [{ extraId: "extra-1", quantity: 2 }],
      }),
    );
    expect(mocks.quote).toHaveBeenCalledWith(
      expect.objectContaining({
        selectedExtras: [{ extraId: "extra-1", quantity: 2 }],
      }),
      expect.any(AbortSignal),
    );
    expect(mocks.staffComplete).not.toHaveBeenCalled();
  });
  it("requires a non-cash reference and preserves optional walk-in evidence", async () => {
    const created = vi.fn();
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={created} />);
    await nextStep(true);
    fireEvent.change(screen.getByLabelText(/^Method/), {
      target: { value: "BANK_TRANSFER" },
    });
    expect(
      await screen.findByRole("option", {
        name: "BPI · Muni Muni Resort · 09171234567",
      }),
    ).toBeInTheDocument();
    const reference = screen.getByLabelText(/^Payment reference/);
    expect(reference).toBeRequired();
    fireEvent.change(reference, { target: { value: "TRANSFER-1" } });
    const file = new File(["proof"], "walk-in.png", { type: "image/png" });
    const evidence = screen.getByLabelText(/^Payment screenshot \(optional\)/);
    expect(evidence).not.toBeRequired();
    fireEvent.change(evidence, { target: { files: [file] } });
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() => expect(created).toHaveBeenCalledOnce());
    expect(mocks.walkIn).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: "1200.00",
        method: "BANK_TRANSFER",
        paymentAccountId: "account-1",
        externalReference: "TRANSFER-1",
        email: "",
        file,
      }),
    );
  });
  it("holds an advance booking before payment and immediately creates a confirmed reservation", async () => {
    const created = vi.fn();
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={created} />);
    await nextStep(false);
    expect(screen.queryByLabelText(/^Method/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Email/), {
      target: { value: "ana@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Payment option/), {
      target: { value: "DOWNPAYMENT" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to payment" }),
    );
    await screen.findByText("Payment window");
    fireEvent.change(screen.getByLabelText(/^Payment reference/), {
      target: { value: "TRANSFER-1" },
    });
    fireEvent.change(screen.getByLabelText(/^Payment proof/), {
      target: {
        files: [new File(["proof"], "payment.png", { type: "image/png" })],
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create confirmed booking" }),
    );
    await waitFor(() => expect(created).toHaveBeenCalledOnce());
    expect(mocks.staffComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        reference: "STAFF-HOLD-AAAAAAAAAAAAAAAA",
        amount: "600.00",
        method: "BANK_TRANSFER",
        paymentAccountId: "account-1",
      }),
    );
    expect(mocks.staffHold).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentOption: "DOWNPAYMENT",
        selectedExtras: [],
      }),
    );
    expect(mocks.staffHold.mock.calls[0][0]).not.toHaveProperty("method");
    expect(mocks.staffHold.mock.calls[0][0]).not.toHaveProperty(
      "paymentAccountId",
    );
    const submitted = mocks.staffComplete.mock.calls[0][0];
    expect(submitted.externalReference).toBe("TRANSFER-1");
    expect(submitted.method).toBe("BANK_TRANSFER");
    expect(mocks.walkIn).not.toHaveBeenCalled();
  });
  it("blocks unavailable capacity before payment", async () => {
    mocks.availability.mockResolvedValue({ available: false });
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await chooseStay();
    await screen.findByText(
      "No available day tour packages for these dates and guests.",
    );
    expect(screen.queryByLabelText("First name")).not.toBeInTheDocument();
    expect(mocks.walkIn).not.toHaveBeenCalled();
  });
  it("keeps an uncertain identical retry on the same key across Manila midnight", async () => {
    mocks.walkIn.mockRejectedValueOnce(
      new ApiRequestError({ status: 502, message: "Unavailable" }),
    );
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep();
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await screen.findByText(/Retry the same details/);
    const firstKey = mocks.walkIn.mock.calls[0][0].idempotencyKey;
    mocks.today = "2026-10-10";
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() => expect(mocks.walkIn).toHaveBeenCalledTimes(2));
    expect(mocks.walkIn.mock.calls[1][0].idempotencyKey).toBe(firstKey);
  });
  it("creates a new key when the guest details change after a failed attempt", async () => {
    mocks.walkIn.mockRejectedValueOnce(
      new ApiRequestError({ status: 400, message: "Invalid phone" }),
    );
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep();
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() => expect(mocks.walkIn).toHaveBeenCalledOnce());
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Create paid booking" }),
      ).toBeEnabled(),
    );
    fireEvent.change(screen.getByLabelText(/^Phone/), {
      target: { value: "+639179876543" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await waitFor(() => expect(mocks.walkIn).toHaveBeenCalledTimes(2));
    expect(mocks.walkIn.mock.calls[1][0].idempotencyKey).not.toBe(
      mocks.walkIn.mock.calls[0][0].idempotencyKey,
    );
  });
  it("prevents duplicate submission and modal dismissal while creating", async () => {
    let finish!: (value: unknown) => void;
    mocks.walkIn.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const close = vi.fn();
    render(<CreateBookingDialog onClose={close} onCreated={vi.fn()} />);
    await nextStep();
    const submit = screen.getByRole("button", { name: "Create paid booking" });
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.walkIn).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(close).not.toHaveBeenCalled();
    expect(submit).toBeDisabled();
    finish({ id: "booking-1" });
    await waitFor(() => expect(submit).toBeEnabled());
  });

  it("clears a conflicted staff hold without automatically retrying completion", async () => {
    mocks.staffComplete.mockRejectedValue(
      new ApiRequestError({
        status: 409,
        message: "Voucher unavailable",
        body: {
          statusCode: 409,
          message: "Voucher unavailable",
          code: "VOUCHER_ALREADY_HELD",
        },
      }),
    );
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep(false);
    fireEvent.change(screen.getByLabelText(/^Email/), {
      target: { value: "ana@example.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to payment" }),
    );
    await screen.findByText("Payment window");
    fireEvent.change(screen.getByLabelText(/^Payment reference/), {
      target: { value: "REF123" },
    });
    fireEvent.change(screen.getByLabelText(/^Payment proof/), {
      target: {
        files: [new File(["proof"], "payment.png", { type: "image/png" })],
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Create confirmed booking" }),
    );
    await screen.findByText(/This voucher is held by another checkout/);
    expect(mocks.staffComplete).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("button", { name: "Create confirmed booking" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });
  it("requires another availability check after a creation conflict", async () => {
    mocks.walkIn.mockRejectedValue(
      new ApiRequestError({ status: 409, message: "Inventory unavailable" }),
    );
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await nextStep();
    fireEvent.click(
      screen.getByRole("button", { name: "Create paid booking" }),
    );
    await screen.findByText(/Price or availability changed/);
    expect(
      screen.getByRole("button", { name: "Continue" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create paid booking" }),
    ).not.toBeInTheDocument();
  });
});
