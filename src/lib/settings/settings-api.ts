import { ApiRequestError, apiRequest } from "@/lib/api";
import type { ResortSettings, UpdateResortSettingsInput } from "./types";

function parseSettings(value: unknown): ResortSettings {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return invalidResponse();
  const settings = value as Record<string, unknown>;
  const valid =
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
