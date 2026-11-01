import { ApiRequestError, apiRequest } from "@/lib/api";
import type { ResortSettings, UpdateResortSettingsInput } from "./types";

const moneyPattern = /^(?:0|[1-9]\d{0,9})\.\d{2}$/;

function parseSettings(value: unknown): ResortSettings {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return invalidResponse();
  const settings = value as Record<string, unknown>;
  const valid =
    typeof settings.bookingChangeFee === "string" &&
    moneyPattern.test(settings.bookingChangeFee) &&
    typeof settings.bookingCancellationFee === "string" &&
    moneyPattern.test(settings.bookingCancellationFee) &&
    typeof settings.bookingChangeCutoffDays === "number" &&
    Number.isInteger(settings.bookingChangeCutoffDays) &&
    settings.bookingChangeCutoffDays >= 0 &&
    settings.bookingChangeCutoffDays <= 365 &&
    typeof settings.bookingCancellationCutoffDays === "number" &&
    Number.isInteger(settings.bookingCancellationCutoffDays) &&
    settings.bookingCancellationCutoffDays >= 0 &&
    settings.bookingCancellationCutoffDays <= 365 &&
    typeof settings.bookingChangePaymentWindowMinutes === "number" &&
    Number.isInteger(settings.bookingChangePaymentWindowMinutes) &&
    settings.bookingChangePaymentWindowMinutes >= 1 &&
    settings.bookingChangePaymentWindowMinutes <= 1440 &&
    typeof settings.reservationDownpaymentPercentage === "number" &&
    Number.isInteger(settings.reservationDownpaymentPercentage) &&
    settings.reservationDownpaymentPercentage >= 1 &&
    settings.reservationDownpaymentPercentage <= 99 &&
    typeof settings.checkoutHoldMinutes === "number" &&
    Number.isInteger(settings.checkoutHoldMinutes) &&
    settings.checkoutHoldMinutes >= 1 &&
    settings.checkoutHoldMinutes <= 60 &&
    typeof settings.rentalOpeningTime === "string" &&
    typeof settings.rentalCutoffTime === "string" &&
    typeof settings.overnightCheckInTime === "string" &&
    typeof settings.overnightCheckOutTime === "string" &&
    typeof settings.dayTourCheckInTime === "string" &&
    typeof settings.dayTourCheckOutTime === "string" &&
    typeof settings.dayTourDailyCapacity === "number" &&
    typeof settings.updatedAt === "string";
  if (!valid) return invalidResponse();
  return settings as unknown as ResortSettings;
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected resort settings response.",
  });
}

export async function getResortSettings(): Promise<ResortSettings> {
  return parseSettings(await apiRequest<unknown>("/settings"));
}

export async function updateResortSettings(
  input: UpdateResortSettingsInput,
): Promise<ResortSettings> {
  return parseSettings(
    await apiRequest<unknown>("/settings", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}
