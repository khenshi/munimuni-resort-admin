import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createAccommodationType,
  deleteAccommodationUnit,
  getAccommodationUnitBookings,
  getAccommodationValidationFieldErrors,
  updateAccommodationType,
} from "@/lib/accommodations/accommodations-api";
import { ApiRequestError } from "@/lib/api";

const accommodationType = {
  id: "ce56cc18-9272-490c-900a-c459db55fef5",
  name: "Seaside",
  description: null,
  maxGuests: 4,
  status: "INACTIVE",
  amenities: [],
  images: [],
  unitCount: 3,
  activeUnitCount: 3,
  createdAt: "2026-09-21T08:00:00.000Z",
  updatedAt: "2026-09-21T08:00:00.000Z",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("accommodation mutation contract", () => {
  it("sends creation generation and parses generated units explicitly", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        ...accommodationType,
        generatedUnits: [
          {
            id: "unit-1",
            code: "SEASIDE-01",
            name: "Seaside 1",
            status: "ACTIVE",
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await createAccommodationType({
      name: "Seaside",
      maxGuests: 4,
      unitGeneration: { count: 3, codePrefix: "SEASIDE" },
    });

    expect(response.generatedUnits).toEqual([
      {
        id: "unit-1",
        code: "SEASIDE-01",
        name: "Seaside 1",
        status: "ACTIVE",
      },
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      name: "Seaside",
      maxGuests: 4,
      unitGeneration: { count: 3, codePrefix: "SEASIDE" },
    });
  });

  it("sends edit-time target provisioning and accepts an empty generated list", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ ...accommodationType, generatedUnits: [] }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const response = await updateAccommodationType(accommodationType.id, {
      unitProvisioning: { targetCount: 3, codePrefix: "SEASIDE" },
    });

    expect(response.generatedUnits).toEqual([]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
      unitProvisioning: { targetCount: 3, codePrefix: "SEASIDE" },
    });
  });

  it.each([
    { ...accommodationType, generatedUnits: undefined },
    {
      ...accommodationType,
      generatedUnits: [{ id: "unit-1", code: "SEASIDE-01", name: "Seaside 1" }],
    },
    { ...accommodationType, unitCount: -1, generatedUnits: [] },
    { ...accommodationType, unitCount: 1.5, generatedUnits: [] },
    {
      ...accommodationType,
      unitCount: 2,
      activeUnitCount: 3,
      generatedUnits: [],
    },
  ])(
    "rejects malformed mutation response %#",
    async (body: Record<string, unknown>) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(body)));

      await expect(
        createAccommodationType({ name: "Seaside", maxGuests: 4 }),
      ).rejects.toMatchObject({ status: 502 });
    },
  );

  it("maps nested create and update validation paths to form fields", () => {
    const error = new ApiRequestError({
      status: 400,
      message: "Validation failed",
      body: {
        statusCode: 400,
        message: "Validation failed",
        errors: [
          {
            code: "too_small",
            message: "At least one unit is required",
            path: ["unitGeneration", "count"],
          },
          {
            code: "invalid_format",
            message: "Use letters, numbers, and hyphens",
            path: ["unitProvisioning", "codePrefix"],
          },
          {
            code: "too_small",
            message: "A name is required",
            path: ["name"],
          },
        ],
      },
    });

    expect(getAccommodationValidationFieldErrors(error)).toEqual({
      physicalUnitCount: "At least one unit is required",
      unitCodePrefix: "Use letters, numbers, and hyphens",
      name: "A name is required",
    });
  });

  it("sends permanent unit deletion to the backend route", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await deleteAccommodationUnit("unit-1");

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/accommodation-units/unit-1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("loads upcoming and checked-in unit bookings from the detail route", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          {
            id: "reservation-1",
            bookingReference: "MUNI-001",
            status: "CONFIRMED",
            packageName: "Overnight package",
            guestName: "Maria Santos",
            guestCount: 2,
            startDate: "2026-11-20",
            endDate: "2026-11-22",
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getAccommodationUnitBookings("unit-1")).resolves.toEqual([
      expect.objectContaining({
        bookingReference: "MUNI-001",
        status: "CONFIRMED",
      }),
    ]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "/api/backend/accommodation-units/unit-1/bookings",
    );
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
