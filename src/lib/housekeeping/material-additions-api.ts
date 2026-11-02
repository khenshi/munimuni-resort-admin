import { ApiRequestError, apiRequest } from "@/lib/api";
import { parseHousekeepingRoomMaterial } from "./task-types-api";
import type {
  AccommodationUnitMaterialAdditions,
  ReplaceHousekeepingMaterialsInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected housekeeping response.",
  });
}

export function parseAccommodationUnitMaterialAdditions(
  value: unknown,
): AccommodationUnitMaterialAdditions {
  if (
    !isRecord(value) ||
    typeof value.accommodationUnitId !== "string" ||
    !Array.isArray(value.materials)
  )
    invalidResponse();
  return {
    accommodationUnitId: value.accommodationUnitId,
    materials: value.materials.map(parseHousekeepingRoomMaterial),
  };
}

export async function getAccommodationUnitMaterialAdditions(
  id: string,
): Promise<AccommodationUnitMaterialAdditions> {
  return parseAccommodationUnitMaterialAdditions(
    await apiRequest<unknown>(
      `/accommodation-units/${encodeURIComponent(id)}/material-additions`,
    ),
  );
}

export async function replaceAccommodationUnitMaterialAdditions(
  id: string,
  input: ReplaceHousekeepingMaterialsInput,
): Promise<AccommodationUnitMaterialAdditions> {
  return parseAccommodationUnitMaterialAdditions(
    await apiRequest<unknown>(
      `/accommodation-units/${encodeURIComponent(id)}/material-additions`,
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
    ),
  );
}
