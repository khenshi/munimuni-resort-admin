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
import { ReservationFollowUpView } from "@/app/catalog/reservation/reservation-follow-up-view";

const mocks = vi.hoisted(() => ({
  lookupReservation: vi.fn(),
  lookupOccupants: vi.fn(),
  replaceOccupants: vi.fn(),
  lookupProofs: vi.fn(),
  submitProof: vi.fn(),
}));
vi.mock("@/lib/public-reservations/public-reservations-api", () => ({
  lookupPublicReservation: mocks.lookupReservation,
  lookupPublicOccupants: mocks.lookupOccupants,
  replacePublicOccupants: mocks.replaceOccupants,
}));
vi.mock("@/lib/public-payments/public-payment-submissions-api", () => ({
  lookupRemainingBalancePaymentProofs: mocks.lookupProofs,
  submitRemainingBalancePaymentProof: mocks.submitProof,
}));

const reservation = {
  bookingReference: "MUNI-A1B2C3D4E5F60708",
  status: "CONFIRMED",
  bookingType: "ADVANCE_RESERVATION",
  package: { name: "Family Escape" },
  stay: { startDate: "2026-11-01", endDate: "2026-11-02", guestCount: 2 },
  contact: {
    firstName: "Guest",
    lastName: "Person",
    email: "guest@example.com",
  },
  pricing: { totalAmount: "1200.00" },
  paymentSummary: {
    netPaidAmount: "600.00",
    balanceDue: "600.00",
    state: "PARTIALLY_PAID",
  },
};
const occupants = {
  bookingReference: reservation.bookingReference,
  expectedCount: 2,
  registeredCount: 1,
  complete: false,
  occupants: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      firstName: "Guest",
      lastName: "Person",
      category: "ADULT",
    },
  ],
};
const proof = {
  id: "22222222-2222-4222-8222-222222222222",
  amount: "600.00",
  status: "PENDING",
  externalReference: "GCASH-1",
  submittedAt: "2026-10-14T02:00:00.000Z",
  reviewedAt: null,
  rejectionReason: null,
  method: null,
  purpose: "RESERVATION_BALANCE",
  proof: {
    url: "https://example.com/proof.png",
    expiresAt: "2026-10-14T02:05:00.000Z",
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.lookupReservation.mockResolvedValue(reservation);
  mocks.lookupOccupants.mockResolvedValue(occupants);
  mocks.replaceOccupants.mockResolvedValue(occupants);
  mocks.lookupProofs.mockResolvedValue({ submissions: [proof] });
  mocks.submitProof.mockResolvedValue(proof);
  vi.stubGlobal("crypto", {
    randomUUID: () => "33333333-3333-4333-8333-333333333333",
  });
});
afterEach(cleanup);

describe("ReservationFollowUpView", () => {
  it("loads reference-only reservation, guest list, and proof history", async () => {
    render(<ReservationFollowUpView />);
    fireEvent.change(screen.getByLabelText(/Booking reference/), {
      target: { value: " muni-a1b2c3d4e5f60708 " },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Look up reservation" }),
    );

    await screen.findByText("Family Escape");
    expect(screen.getAllByText("₱600.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Guest Person").length).toBeGreaterThan(0);
    await screen.findByText(/GCASH-1/);
    expect(mocks.lookupReservation).toHaveBeenCalledWith(
      "MUNI-A1B2C3D4E5F60708",
    );
    expect(mocks.lookupOccupants).toHaveBeenCalledWith("MUNI-A1B2C3D4E5F60708");
    expect(mocks.lookupProofs).toHaveBeenCalledWith("MUNI-A1B2C3D4E5F60708");
  });

  it("replaces the guest list with contact email and returned server data", async () => {
    const updatedOccupants = {
      ...occupants,
      registeredCount: 2,
      complete: true,
      occupants: [
        occupants.occupants[0],
        {
          id: "44444444-4444-4444-8444-444444444444",
          firstName: "Second",
          lastName: "Guest",
          category: "MINOR",
          dateOfBirth: "2018-04-12",
          email: null,
          phone: null,
        },
      ],
    };
    mocks.replaceOccupants.mockResolvedValue(updatedOccupants);
    render(<ReservationFollowUpView />);
    fireEvent.change(screen.getByLabelText(/Booking reference/), {
      target: { value: reservation.bookingReference },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Look up reservation" }),
    );
    await screen.findByText("Update guest list");
    fireEvent.click(screen.getByRole("button", { name: "Add guest" }));
    const firstNames = screen.getAllByLabelText(/First name/);
    fireEvent.change(firstNames[1], { target: { value: "Second" } });
    const lastNames = screen.getAllByLabelText(/Last name/);
    fireEvent.change(lastNames[1], { target: { value: "Guest" } });
    fireEvent.change(screen.getAllByLabelText(/Guest category/)[1], {
      target: { value: "MINOR" },
    });
    fireEvent.change(screen.getAllByLabelText(/Date of birth/)[1], {
      target: { value: "2018-04-12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save guest list" }));

    await screen.findByText(
      "The guest list was updated from the booking service.",
    );
    expect(mocks.replaceOccupants).toHaveBeenCalledWith({
      bookingReference: reservation.bookingReference,
      email: reservation.contact.email,
      occupants: [
        {
          firstName: "Guest",
          lastName: "Person",
          category: "ADULT",
          dateOfBirth: null,
          email: null,
          phone: null,
        },
        {
          firstName: "Second",
          lastName: "Guest",
          category: "MINOR",
          dateOfBirth: "2018-04-12",
          email: null,
          phone: null,
        },
      ],
    });
  });

  it("submits the refreshed balance and preserves the retry payload after failure", async () => {
    mocks.submitProof
      .mockRejectedValueOnce(new Error("Connection lost"))
      .mockResolvedValueOnce(proof);
    render(<ReservationFollowUpView />);
    fireEvent.change(screen.getByLabelText(/Booking reference/), {
      target: { value: reservation.bookingReference },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Look up reservation" }),
    );
    await screen.findByText("Family Escape");
    fireEvent.change(screen.getByLabelText(/Payment reference/), {
      target: { value: " GCASH-NEW " },
    });
    const file = new File(["proof"], "proof.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/Private payment proof/), {
      target: { files: [file] },
    });
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Submit proof for review" })
        .closest("form")!,
    );
    await waitFor(() => expect(mocks.submitProof).toHaveBeenCalledTimes(1));
    await screen.findByText(/Keep the same proof/);
    expect(screen.getByDisplayValue(/GCASH-NEW/)).toBeInTheDocument();
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Submit proof for review" })
        .closest("form")!,
    );
    await screen.findByText("Your proof was submitted for staff review.");
    expect(mocks.submitProof).toHaveBeenCalledTimes(2);
    expect(mocks.submitProof.mock.calls[0][0]).toMatchObject({
      bookingReference: reservation.bookingReference,
      email: reservation.contact.email,
      amount: "600.00",
      externalReference: " GCASH-NEW ",
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
      file,
    });
    expect(mocks.submitProof.mock.calls[1][0].idempotencyKey).toBe(
      mocks.submitProof.mock.calls[0][0].idempotencyKey,
    );
  });

  it("starts a new retry identity when proof details change", async () => {
    vi.stubGlobal("crypto", {
      randomUUID: vi
        .fn()
        .mockReturnValueOnce("33333333-3333-4333-8333-333333333333")
        .mockReturnValueOnce("44444444-4444-4444-8444-444444444444"),
    });
    mocks.submitProof
      .mockRejectedValueOnce(new Error("Connection lost"))
      .mockRejectedValueOnce(new Error("Connection lost again"));
    render(<ReservationFollowUpView />);
    fireEvent.change(screen.getByLabelText(/Booking reference/), {
      target: { value: reservation.bookingReference },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Look up reservation" }),
    );
    await screen.findByText("Family Escape");
    fireEvent.change(screen.getByLabelText(/Payment reference/), {
      target: { value: "GCASH-FIRST" },
    });
    const firstFile = new File(["first"], "first.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/Private payment proof/), {
      target: { files: [firstFile] },
    });
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Submit proof for review" })
        .closest("form")!,
    );
    await waitFor(() => expect(mocks.submitProof).toHaveBeenCalledTimes(1));
    await screen.findByRole("alert");
    const firstRetryKey = mocks.submitProof.mock.calls[0][0].idempotencyKey;

    fireEvent.change(screen.getByLabelText(/Payment reference/), {
      target: { value: "GCASH-SECOND" },
    });
    const secondFile = new File(["second"], "second.png", {
      type: "image/png",
    });
    fireEvent.change(screen.getByLabelText(/Private payment proof/), {
      target: { files: [secondFile] },
    });
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Submit proof for review" })
        .closest("form")!,
    );
    await waitFor(() => expect(mocks.submitProof).toHaveBeenCalledTimes(2));
    expect(mocks.submitProof.mock.calls[1][0].idempotencyKey).not.toBe(
      firstRetryKey,
    );
    expect(mocks.submitProof.mock.calls[1][0].file).toBe(secondFile);
  });

  it("keeps an unresolved proof draft through a failed same-reference refresh", async () => {
    mocks.lookupReservation
      .mockResolvedValueOnce(reservation)
      .mockRejectedValueOnce(new Error("Temporary lookup failure"));
    mocks.submitProof.mockRejectedValueOnce(new Error("Connection lost"));
    render(<ReservationFollowUpView />);
    fireEvent.change(screen.getByLabelText(/Booking reference/), {
      target: { value: reservation.bookingReference },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Look up reservation" }),
    );
    await screen.findByText(/GCASH-1/);
    fireEvent.change(screen.getByLabelText(/Payment reference/), {
      target: { value: "GCASH-RETRY" },
    });
    const file = new File(["proof"], "proof.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText(/Private payment proof/), {
      target: { files: [file] },
    });
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Submit proof for review" })
        .closest("form")!,
    );
    await waitFor(() => expect(mocks.submitProof).toHaveBeenCalledTimes(1));
    await screen.findByRole("alert");
    fireEvent.click(
      screen.getByRole("button", { name: "Refresh reservation" }),
    );
    await screen.findByText("The reservation could not be loaded.");
    expect(screen.getByDisplayValue("GCASH-RETRY")).toBeInTheDocument();
    expect(screen.getByText("proof.png")).toBeInTheDocument();
    expect(screen.getByLabelText(/Private payment proof/)).toHaveProperty(
      "files",
      expect.objectContaining({ length: 1 }),
    );
  });
});
