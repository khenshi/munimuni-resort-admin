import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createBookingExtra,
  listPublicBookingExtras,
  parseBookingExtra,
  parseBookingExtraList,
  updateBookingExtra,
} from "@/lib/booking-extras";

afterEach(() => {
  vi.unstubAllGlobals();
});

const extra = {
  id: "b9271c63-36dc-4c1e-adc6-27d58b019ba8",
  name: "Early Check-in",
  slug: "early-check-in",
  description: "Arrive before the standard check-in time.",
  status: "ACTIVE",
  applicablePackageTypes: ["OVERNIGHT"],
  pricingMode: "FLAT",
  price: "500.00",
  maxQuantity: null,
  effect: "EARLY_CHECK_IN",
  earlyCheckInTime: "10:00",
  createdAt: "2026-09-21T00:00:00.000Z",
  updatedAt: "2026-09-21T00:00:00.000Z",
};

describe("booking extras contract", () => {
  it("loads active public extras for the selected package type", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: extra.id,
              name: extra.name,
              slug: extra.slug,
              description: extra.description,
              applicablePackageTypes: extra.applicablePackageTypes,
              pricingMode: extra.pricingMode,
              price: extra.price,
              maxQuantity: extra.maxQuantity,
              effect: extra.effect,
              earlyCheckInTime: extra.earlyCheckInTime,
            },
          ],
        }),
        { headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listPublicBookingExtras("OVERNIGHT")).resolves.toMatchObject([
      { id: extra.id, price: "500.00" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/public/booking-extras?packageType=OVERNIGHT",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("parses a Swagger-compatible catalog entry", () => {
    expect(parseBookingExtra(extra)).toEqual(extra);
  });

  it("parses backend pagination", () => {
    expect(
      parseBookingExtraList({
        data: [extra],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    ).toMatchObject({ pagination: { total: 1 }, data: [extra] });
  });

  it("rejects unsupported catalog enum values", () => {
    expect(() =>
      parseBookingExtra({ ...extra, pricingMode: "PER_BOOKING" }),
    ).toThrow("Something went wrong. Try again.");
  });

  it("submits decimal-string catalog fields without a slug to the create route", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(extra), {
        status: 201,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createBookingExtra({
      name: "Early Check-in",
      applicablePackageTypes: ["OVERNIGHT"],
      pricingMode: "FLAT",
      price: "500.00",
      effect: "EARLY_CHECK_IN",
      earlyCheckInTime: "10:00",
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/booking-extras",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(request.body))).toMatchObject({
      price: "500.00",
      effect: "EARLY_CHECK_IN",
    });
    expect(JSON.parse(String(request.body))).not.toHaveProperty("slug");
  });

  it("keeps editable slugs on update requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ...extra, slug: "early-arrival" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await updateBookingExtra(extra.id, { slug: "early-arrival" });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(request.body))).toEqual({
      slug: "early-arrival",
    });
  });

  it("uses PATCH for lifecycle changes", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ...extra, status: "INACTIVE" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await updateBookingExtra(extra.id, { status: "INACTIVE" });

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/backend/booking-extras/${extra.id}`,
      expect.objectContaining({ method: "PATCH", credentials: "include" }),
    );
  });
});
