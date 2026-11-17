import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createBookingDateBlock,
  deactivateBookingDateBlock,
  listBookingDateBlocks,
  parseBookingDateBlock,
} from "@/lib/booking-date-blocks";

afterEach(() => {
  vi.unstubAllGlobals();
});

const block = {
  id: "b0a6f1af-0ad4-4dfc-9c8e-f2f137c8ac31",
  startDate: "2026-12-01",
  endDate: "2026-12-04",
  reason: null,
  status: "ACTIVE",
  createdBy: {
    id: "a397bdf8-32ec-4d98-a6a8-48d93564934c",
    name: "Admin User",
  },
  deactivatedBy: null,
  createdAt: "2026-11-14T00:00:00.000Z",
  deactivatedAt: null,
  updatedAt: "2026-11-14T00:00:00.000Z",
};

describe("booking date block contract", () => {
  it("parses optional reasons and the exclusive backend end date", () => {
    expect(parseBookingDateBlock(block)).toEqual(block);
  });

  it("uses filters and preserves the backend list shape", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [block] }), {
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      listBookingDateBlocks({
        from: "2026-12-01",
        to: "2026-12-31",
        status: "ACTIVE",
      }),
    ).resolves.toEqual({ data: [block] });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/backend/booking-date-blocks?from=2026-12-01&to=2026-12-31&status=ACTIVE",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("creates and deactivates blocks without a deactivation payload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(block), {
          status: 201,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...block, status: "INACTIVE" }), {
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await createBookingDateBlock({
      startDate: block.startDate,
      endDate: block.endDate,
    });
    await deactivateBookingDateBlock(block.id);

    const createRequest = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(createRequest.body))).toEqual({
      startDate: block.startDate,
      endDate: block.endDate,
    });
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      `/api/backend/booking-date-blocks/${block.id}/deactivate`,
    );
    const deactivateRequest = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(deactivateRequest.body).toBeUndefined();
  });
});
