import { describe, expect, it, vi, afterEach } from "vitest";
import {
  parseDeactivationPreview,
  getDeactivationPreview,
  deactivateUnit,
} from "@/lib/accommodations/unit-deactivation";
import { parseApiErrorBody } from "@/lib/api/errors";
const preview = {
  unit: {
    id: "unit",
    code: "D-01",
    name: "Room",
    status: "ACTIVE",
    accommodationTypeId: "type",
  },
  previewToken: "a".repeat(64),
  hasCheckedInOccupant: false,
  affectedReservations: [],
  validPaymentRequestHolds: [],
  unresolvedAssignmentIds: [],
  catalogBlocker: null,
  canDeactivate: true,
};
afterEach(() => vi.unstubAllGlobals());
describe("deactivation API boundary", () => {
  it("validates preview shape and token", () => {
    expect(parseDeactivationPreview(preview)).toEqual(preview);
    for (const change of [
      { previewToken: "invalid" },
      { catalogBlocker: undefined },
      { validPaymentRequestHolds: [{}] },
      { hasCheckedInOccupant: "false" },
      { unit: {} },
    ])
      expect(() =>
        parseDeactivationPreview({ ...preview, ...change }),
      ).toThrow();
  });
  it("retains stable conflict codes and assignment IDs", () => {
    expect(
      parseApiErrorBody({
        statusCode: 409,
        message: "Unavailable",
        code: "REPLACEMENT_UNAVAILABLE",
        assignmentIds: ["assignment", 1],
      }),
    ).toMatchObject({
      code: "REPLACEMENT_UNAVAILABLE",
      assignmentIds: ["assignment"],
    });
  });
  it("uses proxy preview and POST endpoints without a direct PATCH", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(preview), {
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            unitId: "unit",
            status: "INACTIVE",
            replacements: [],
          }),
          { headers: { "content-type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetch);
    await getDeactivationPreview("unit");
    await deactivateUnit("unit", {
      previewToken: preview.previewToken,
      reason: "Scheduled repairs",
      replacements: [],
    });
    expect(fetch.mock.calls[0][0]).toBe(
      "/api/backend/accommodation-units/unit/deactivation-preview",
    );
    expect(fetch.mock.calls[1][1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({
        previewToken: preview.previewToken,
        reason: "Scheduled repairs",
        replacements: [],
      }),
    });
  });
});
