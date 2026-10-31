import { ApiRequestError, apiRequest } from "@/lib/api";
import { parseHousekeepingRoomMaterial } from "./task-types-api";
import type {
  AccommodationTypeMaterialStandards,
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

export function parseAccommodationTypeMaterialStandards(
  value: unknown,
): AccommodationTypeMaterialStandards {
  if (
    !isRecord(value) ||
    typeof value.accommodationTypeId !== "string" ||
    !Array.isArray(value.materials)
  )
    invalidResponse();
  return {
    accommodationTypeId: value.accommodationTypeId,
    materials: value.materials.map(parseHousekeepingRoomMaterial),
  };
}

export async function getAccommodationTypeMaterialStandards(
  id: string,
): Promise<AccommodationTypeMaterialStandards> {
  return parseAccommodationTypeMaterialStandards(
    await apiRequest<unknown>(
      `/accommodation-types/${encodeURIComponent(id)}/material-standards`,
    ),
  );
}

export async function replaceAccommodationTypeMaterialStandards(
  id: string,
  input: ReplaceHousekeepingMaterialsInput,
): Promise<AccommodationTypeMaterialStandards> {
  return parseAccommodationTypeMaterialStandards(
    await apiRequest<unknown>(
      `/accommodation-types/${encodeURIComponent(id)}/material-standards`,
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
    ),
  );
}
