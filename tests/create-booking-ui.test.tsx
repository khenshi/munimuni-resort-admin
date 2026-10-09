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
  quote: vi.fn(),
  walkIn: vi.fn(),
  advance: vi.fn(),
}));
vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: { id: "staff", permissions: mocks.permissions } }),
}));
vi.mock("@/lib/catalog/public-catalog-api", async (original) => ({
  ...(await original<typeof import("@/lib/catalog/public-catalog-api")>()),
  listPublicPackages: mocks.list,
  quotePublicReservation: mocks.quote,
}));
vi.mock("@/lib/reservations/create-booking", async (original) => ({
  ...(await original<typeof import("@/lib/reservations/create-booking")>()),
  manilaBookingToday: () => mocks.today,
  createWalkInBooking: mocks.walkIn,
  bookingFileFingerprint: async (file: File | null) =>
    file ? { digest: file.name } : null,
}));
vi.mock("@/lib/booking-payments/booking-payments-api", () => ({
  submitBookingPaymentRequest: mocks.advance,
}));

const packageItem = { id: "package-1", name: "Day tour", type: "DAY_TOUR" };
const quote = {
  package: packageItem,
  stay: { startDate: "2026-10-09", endDate: "2026-10-09", guestCount: 1 },
  pricing: { totalAmount: "1200.00" },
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
  mocks.quote.mockResolvedValue(quote);
  mocks.walkIn.mockResolvedValue({
    id: "booking-1",
    bookingReference: "MUNI-TEST",
    status: "CONFIRMED",
    bookingType: "WALK_IN",
  });
  mocks.advance.mockResolvedValue({
    reference: "PAYREQ-TEST",
    status: "PENDING_REVIEW",
    booking: {
      package: packageItem,
      contact: { firstName: "Ana", lastName: "Guest" },
      stay: { guestCount: 1 },
    },
  });
});
afterEach(cleanup);
async function nextStep(walkIn = true) {
  await screen.findByRole("combobox", { name: "Package" });
  if (walkIn)
    fireEvent.click(screen.getByRole("button", { name: /Walk-in today/ }));
  fireEvent.click(screen.getByRole("combobox", { name: "Package" }));
  fireEvent.click(screen.getByRole("option", { name: /Day tour/ }));
  fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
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
  it("identifies quote failures and retains a support reference without exposing server details", async () => {
    mocks.quote.mockRejectedValue(
      new ApiRequestError({
        status: 500,
        message: "Prisma database failure",
        requestId: "request-quote-1",
      }),
    );
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await screen.findByRole("combobox", { name: "Package" });
    fireEvent.click(screen.getByRole("combobox", { name: "Package" }));
    fireEvent.click(screen.getByRole("option", { name: /Day tour/ }));
    fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
    await screen.findByText(
      "Availability could not be checked. Try again shortly.",
    );
    expect(screen.getByText("Reference: request-quote-1")).toBeInTheDocument();
    expect(screen.queryByText(/Prisma/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Check availability" }),
    ).toBeEnabled();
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
    await nextStep();
    expect(screen.getByLabelText(/^Email \(optional\)/)).not.toBeRequired();
    expect(screen.queryByLabelText(/Payment proof/)).not.toBeInTheDocument();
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
      }),
    );
    expect(mocks.advance).not.toHaveBeenCalled();
  });
  it("submits an advance downpayment for approval without claiming a reservation exists", async () => {
    const created = vi.fn();
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={created} />);
    await nextStep(false);
    fireEvent.change(screen.getByLabelText(/^Email/), {
      target: { value: "ana@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^Payment reference/), {
      target: { value: "TRANSFER-1" },
    });
    fireEvent.change(screen.getByLabelText(/^Payment option/), {
      target: { value: "DOWNPAYMENT" },
    });
    fireEvent.change(screen.getByLabelText(/^Payment proof/), {
      target: {
        files: [new File(["proof"], "payment.png", { type: "image/png" })],
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Submit for approval" }),
    );
    await screen.findByText("Awaiting approval");
    expect(
      screen.getByText(/will appear in Reservations after payment approval/),
    ).toBeInTheDocument();
    expect(mocks.advance).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentOption: "DOWNPAYMENT",
        amount: "600.00",
      }),
    );
    expect(created).not.toHaveBeenCalled();
    expect(mocks.walkIn).not.toHaveBeenCalled();
  });
  it("blocks unavailable capacity before payment", async () => {
    mocks.quote.mockResolvedValue({
      ...quote,
      availability: {
        available: false,
        unavailableReasons: ["GUEST_LIMIT_EXCEEDED"],
      },
    });
    render(<CreateBookingDialog onClose={vi.fn()} onCreated={vi.fn()} />);
    await screen.findByRole("combobox", { name: "Package" });
    fireEvent.click(screen.getByRole("combobox", { name: "Package" }));
    fireEvent.click(screen.getByRole("option", { name: /Day tour/ }));
    fireEvent.click(screen.getByRole("button", { name: "Check availability" }));
    await screen.findByText(
      "This package cannot accommodate that many guests.",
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
      screen.getByRole("button", { name: "Check availability" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create paid booking" }),
    ).not.toBeInTheDocument();
  });
});
