// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ResortSettingsView } from "@/app/(dashboard)/settings/components/resort-settings-view";

const mocks = vi.hoisted(() => ({
  user: { id: "staff-1", permissions: ["settings:update"] },
  get: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/components/auth/auth-provider", () => ({
  useAuth: () => ({ user: mocks.user }),
}));
vi.mock("@/lib/settings/settings-api", () => ({
  getResortSettings: mocks.get,
  updateResortSettings: mocks.update,
}));
vi.mock("@/app/(dashboard)/settings/components/payment-accounts-view", () => ({
  PaymentAccountsView: () => null,
}));

const settings = {
  bookingChangeFee: "125.00",
  bookingCancellationFee: "250.00",
  bookingChangeCutoffDays: 2,
  bookingCancellationCutoffDays: 3,
  bookingChangePaymentWindowMinutes: 30,
  reservationDownpaymentPercentage: 50,
  checkoutHoldMinutes: 10,
  rentalOpeningTime: "06:00",
  rentalCutoffTime: "17:00",
  overnightCheckInTime: "14:00",
  overnightCheckOutTime: "12:00",
  dayTourCheckInTime: "08:00",
  dayTourCheckOutTime: "17:00",
  dayTourDailyCapacity: 100,
  updatedAt: "2026-10-14T00:00:00.000Z",
};

afterEach(() => {
  cleanup();
  mocks.get.mockReset();
  mocks.update.mockReset();
});

describe("resort settings editing", () => {
  it("sends only changed booking policy fields with exact fee strings", async () => {
    mocks.get.mockResolvedValue(settings);
    mocks.update.mockResolvedValue({ ...settings, bookingChangeFee: "150.00" });

    render(<ResortSettingsView />);
    expect(await screen.findByDisplayValue("125.00")).toBeInTheDocument();

    fireEvent.change(screen.getByDisplayValue("125.00"), {
      target: { value: "150.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({ bookingChangeFee: "150.00" }),
    );
  });

  it("shows local validation for invalid policy values without saving", async () => {
    mocks.get.mockResolvedValue(settings);

    render(<ResortSettingsView />);
    await screen.findByDisplayValue("125.00");
    fireEvent.change(screen.getByDisplayValue("250.00"), {
      target: { value: "abc" },
    });
    fireEvent.change(screen.getByDisplayValue("50"), {
      target: { value: "100" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));

    expect(
      await screen.findByText(
        "Enter a non-negative amount with exactly 2 decimal places.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a whole percentage from 1 to 99."),
    ).toBeInTheDocument();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("filters fee input and formats both fees to two decimal places", async () => {
    mocks.get.mockResolvedValue(settings);

    render(<ResortSettingsView />);
    const changeFee = await screen.findByDisplayValue("125.00");
    const cancellationFee = screen.getByDisplayValue("250.00");

    fireEvent.change(changeFee, { target: { value: "12abc5.7xyz" } });
    expect(changeFee).toHaveValue("125.7");
    fireEvent.blur(changeFee);
    expect(changeFee).toHaveValue("125.70");

    fireEvent.change(cancellationFee, { target: { value: "x300" } });
    expect(cancellationFee).toHaveValue("300");
    fireEvent.blur(cancellationFee);
    expect(cancellationFee).toHaveValue("300.00");
  });

  it("sends a changed checkout hold duration in minutes", async () => {
    mocks.get.mockResolvedValue(settings);
    mocks.update.mockResolvedValue({ ...settings, checkoutHoldMinutes: 15 });

    render(<ResortSettingsView />);
    fireEvent.change(await screen.findByDisplayValue("10"), {
      target: { value: "15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({ checkoutHoldMinutes: 15 }),
    );
  });

  it("sends changed protected booking cutoff and payment-window fields", async () => {
    mocks.get.mockResolvedValue(settings);
    mocks.update.mockResolvedValue({
      ...settings,
      bookingChangeCutoffDays: 5,
      bookingCancellationCutoffDays: 7,
      bookingChangePaymentWindowMinutes: 45,
    });

    render(<ResortSettingsView />);
    fireEvent.change(await screen.findByDisplayValue("2"), {
      target: { value: "5" },
    });
    fireEvent.change(screen.getByDisplayValue("3"), {
      target: { value: "7" },
    });
    fireEvent.change(screen.getByDisplayValue("30"), {
      target: { value: "45" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith({
        bookingChangeCutoffDays: 5,
        bookingCancellationCutoffDays: 7,
        bookingChangePaymentWindowMinutes: 45,
      }),
    );
  });
});
