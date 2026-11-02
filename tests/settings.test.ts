import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getResortSettings,
  updateResortSettings,
} from "@/lib/settings/settings-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  ...mocks,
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

beforeEach(() => vi.resetAllMocks());

describe("resort settings contracts", () => {
  it("accepts booking policy settings and submits partial fields", async () => {
    mocks.apiRequest.mockResolvedValueOnce(settings).mockResolvedValueOnce({
      ...settings,
      bookingChangeFee: "150.00",
    });

    await expect(getResortSettings()).resolves.toEqual(settings);
    await expect(
      updateResortSettings({ bookingChangeFee: "150.00" }),
    ).resolves.toMatchObject({ bookingChangeFee: "150.00" });

    expect(mocks.apiRequest.mock.calls[1]).toEqual([
      "/settings",
      { method: "PATCH", body: JSON.stringify({ bookingChangeFee: "150.00" }) },
    ]);
  });

  it.each([
    ["bookingChangeFee", "125"],
    ["bookingCancellationFee", "-1.00"],
    ["bookingCancellationFee", "12.5"],
    ["bookingChangeCutoffDays", -1],
    ["bookingChangeCutoffDays", 366],
    ["bookingCancellationCutoffDays", 366],
    ["bookingChangePaymentWindowMinutes", 0],
    ["bookingChangePaymentWindowMinutes", 1441],
    ["reservationDownpaymentPercentage", 100],
    ["reservationDownpaymentPercentage", 50.5],
    ["checkoutHoldMinutes", 0],
    ["checkoutHoldMinutes", 61],
    ["checkoutHoldMinutes", 10.5],
  ])("rejects invalid %s responses", async (key, value) => {
    mocks.apiRequest.mockResolvedValue({ ...settings, [key]: value });

    await expect(getResortSettings()).rejects.toMatchObject({ status: 502 });
  });
});
