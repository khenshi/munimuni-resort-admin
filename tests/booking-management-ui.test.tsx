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
import { BookingManagementView } from "@/app/catalog/booking-management/booking-management-view";
import type {
  BookingFeePolicy,
  BookingManagementPreview,
  BookingManagementToken,
  GuestBookingChange,
  GuestBookingChangeList,
} from "@/lib/booking-management/types";
import type { PublicReservation } from "@/lib/public-reservations/types";

const mocks = vi.hoisted(() => ({
  requestOtp: vi.fn(),
  verifyOtp: vi.fn(),
  getPolicy: vi.fn(),
  lookupReservation: vi.fn(),
  listChanges: vi.fn(),
  preview: vi.fn(),
  submit: vi.fn(),
  withdraw: vi.fn(),
}));

const futureExpiry = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

vi.mock("@/lib/booking-management/booking-management-api", () => ({
  requestBookingManagementOtp: mocks.requestOtp,
  verifyBookingManagementOtp: mocks.verifyOtp,
  getBookingFeePolicy: mocks.getPolicy,
  listGuestBookingChanges: mocks.listChanges,
  previewGuestBookingChange: mocks.preview,
  submitGuestBookingChange: mocks.submit,
  withdrawGuestBookingChange: mocks.withdraw,
}));
vi.mock("@/lib/public-reservations/public-reservations-api", () => ({
  lookupPublicReservation: mocks.lookupReservation,
}));

const token: BookingManagementToken = {
  managementToken: "a".repeat(64),
  expiresAt: futureExpiry(),
};
const policy: BookingFeePolicy = {
  currency: "PHP",
  bookingChangeFee: "100.00",
  bookingCancellationFee: "50.00",
  approvalRequired: true,
};
const reservation: PublicReservation = {
  bookingReference: "MUNI-A1B2C3D4E5F60708",
  bookingType: "ADVANCE_RESERVATION",
  status: "CONFIRMED",
  package: {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Family Escape",
    type: "OVERNIGHT",
    pricingMode: "PER_PERSON",
    basePrice: "1000.00",
    entrancePricePerGuest: "100.00",
    includedGuests: 2,
    inclusions: [],
    accommodationRequirements: [],
  },
  stay: {
    startDate: "2026-11-01",
    endDate: "2026-11-02",
    guestCount: 2,
    numberOfNights: 1,
  },
  schedule: {
    checkInTime: "14:00",
    checkOutTime: "12:00",
    timezone: "Asia/Manila",
    scheduledCheckInAt: "2026-11-01T06:00:00.000Z",
    scheduledCheckOutAt: "2026-11-02T04:00:00.000Z",
  },
  lifecycle: { checkedInAt: null, checkedOutAt: null },
  contact: {
    firstName: "Guest",
    lastName: "Person",
    email: "guest@example.com",
    phone: "+639171234567",
  },
  specialRequests: null,
  extras: [],
  occupantRegistration: {
    expectedCount: 2,
    registeredCount: 1,
    complete: false,
  },
  pricing: {
    chargedEntranceGuestCount: 2,
    packageSubtotal: "1000.00",
    entranceSubtotal: "200.00",
    extrasSubtotal: "0.00",
    totalAmount: "1200.00",
  },
  paymentSummary: {
    paidAmount: "600.00",
    refundedAmount: "0.00",
    netPaidAmount: "600.00",
    balanceDue: "600.00",
    state: "PARTIALLY_PAID",
  },
  deposit: {
    paymentOption: "DOWNPAYMENT",
    percentage: 50,
    requiredAmount: "600.00",
    paymentDeadline: null,
    satisfied: true,
  },
  createdAt: "2026-10-01T02:00:00.000Z",
};
const pendingRequest: GuestBookingChange = {
  id: "22222222-2222-4222-8222-222222222222",
  reservationId: "33333333-3333-4333-8333-333333333333",
  kind: "AMENDMENT",
  status: "PENDING",
  source: "GUEST",
  bookingVersion: 4,
  proposal: null,
  feeQuote: null,
  guestReason: "Need to move the stay.",
  guestMessage: null,
  createdAt: "2026-10-14T02:00:00.000Z",
  decidedAt: null,
  settlement: null,
};
const history: GuestBookingChangeList = {
  data: [pendingRequest],
  page: 1,
  limit: 20,
  total: 1,
};
const preview: BookingManagementPreview = {
  previewToken: "b".repeat(64),
  expiresAt: futureExpiry(),
  bookingVersion: 4,
  kind: "AMENDMENT",
  proposal: null,
  feeQuote: {
    version: 1,
    configuredFee: "100.00",
    appliedFee: "100.00",
    refundableBeforeFee: "0.00",
    revisedCharges: "1300.00",
    revisedPayable: "700.00",
    netRefund: "0.00",
    balanceDue: "700.00",
    availablePayments: "600.00",
  },
  maximumRefund: "0.00",
  balanceDue: "700.00",
};

function authorize() {
  fireEvent.change(screen.getByLabelText(/Booking reference/), {
    target: { value: reservation.bookingReference },
  });
  fireEvent.change(screen.getByLabelText(/Current contact email/), {
    target: { value: reservation.contact.email },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Send verification code" }),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requestOtp.mockResolvedValue({
    message: "If the details match, a code was sent.",
  });
  mocks.verifyOtp.mockResolvedValue(token);
  mocks.getPolicy.mockResolvedValue(policy);
  mocks.lookupReservation.mockResolvedValue(reservation);
  mocks.listChanges.mockResolvedValue(history);
  mocks.preview.mockResolvedValue(preview);
  mocks.submit.mockResolvedValue(pendingRequest);
  mocks.withdraw.mockResolvedValue({ ...pendingRequest, status: "WITHDRAWN" });
  vi.stubGlobal("crypto", {
    randomUUID: () => "44444444-4444-4444-8444-444444444444",
  });
});
afterEach(cleanup);

describe("BookingManagementView", () => {
  it("verifies the OTP and loads the fee policy, reservation and history", async () => {
    render(<BookingManagementView />);
    authorize();
    await screen.findByLabelText(/Verification code/);
    fireEvent.change(screen.getByLabelText(/Verification code/), {
      target: { value: "001234" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Verify and continue" }),
    );

    await screen.findByText("Booking change policy");
    expect(screen.getByText("Family Escape")).toBeInTheDocument();
    expect(screen.getByText("Request history")).toBeInTheDocument();
    expect(mocks.verifyOtp).toHaveBeenCalledWith({
      bookingReference: reservation.bookingReference,
      email: reservation.contact.email,
      otp: "001234",
    });
    expect(mocks.getPolicy).toHaveBeenCalledWith(token.managementToken);
    expect(mocks.listChanges).toHaveBeenCalledWith(token.managementToken, {
      page: 1,
      limit: 20,
    });
    expect(screen.queryByText(token.managementToken)).not.toBeInTheDocument();
  });

  it("requires fee acknowledgement and preserves the retry identity after submission failure", async () => {
    mocks.submit
      .mockRejectedValueOnce(new Error("Connection lost"))
      .mockResolvedValueOnce(pendingRequest);
    render(<BookingManagementView />);
    authorize();
    await screen.findByLabelText(/Verification code/);
    fireEvent.change(screen.getByLabelText(/Verification code/), {
      target: { value: "001234" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Verify and continue" }),
    );
    await screen.findByText("Family Escape");
    fireEvent.click(
      screen.getByRole("button", { name: "Create fresh preview" }),
    );
    await screen.findByText("Server preview · Change");
    fireEvent.change(screen.getByLabelText(/Reason for request/), {
      target: { value: "Need to move the stay." },
    });
    const acknowledgement = screen.getByRole("checkbox");
    expect(acknowledgement).not.toBeChecked();
    expect(
      screen.getByRole("button", { name: "Submit request for staff review" }),
    ).toBeDisabled();
    fireEvent.click(acknowledgement);
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Submit request for staff review" })
        .closest("form")!,
    );
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(1));
    await screen.findByRole("alert");
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Submit request for staff review" })
        .closest("form")!,
    );
    await screen.findByText(/No fee is charged until approval/);
    expect(mocks.submit).toHaveBeenCalledTimes(2);
    expect(mocks.submit.mock.calls[0][1].idempotencyKey).toBe(
      mocks.submit.mock.calls[1][1].idempotencyKey,
    );
    expect(mocks.submit.mock.calls[0][1].acknowledgeFees).toBe(true);
  });

  it("withdraws a pending request from guest-safe history", async () => {
    render(<BookingManagementView />);
    authorize();
    await screen.findByLabelText(/Verification code/);
    fireEvent.change(screen.getByLabelText(/Verification code/), {
      target: { value: "001234" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Verify and continue" }),
    );
    await screen.findByText(/Need to move the stay/);
    fireEvent.click(
      screen.getByRole("button", { name: "Withdraw pending request" }),
    );
    await screen.findByText("WITHDRAWN");
    expect(mocks.withdraw).toHaveBeenCalledWith(
      token.managementToken,
      pendingRequest.id,
    );
  });
});
