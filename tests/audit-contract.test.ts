import { afterEach, describe, expect, it, vi } from "vitest";
import { listAuditLogs } from "@/lib/audit/audit-api";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("audit log response contract", () => {
  it("accepts current backend actions and target types", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          {
            id: "5acaf02e-6d79-43ad-be2e-73438ec81da7",
            actor: {
              id: "a397bdf8-32ec-4d98-a6a8-48d93564934c",
              email: "owner@example.com",
              firstName: "Resort",
              lastName: "Owner",
            },
            action: "HOUSEKEEPING_MATERIAL_MOVEMENT_POSTED",
            targetType: "HOUSEKEEPING_MATERIAL_MOVEMENT",
            targetId: "c0cc0389-4b87-481a-a769-1d8244906d52",
            details: { before: ["users:read"], after: ["roles:read"] },
            ipAddress: "127.0.0.1",
            userAgent: "Mozilla/5.0",
            createdAt: "2026-08-20T08:45:00.000Z",
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listAuditLogs({ page: 1, limit: 20 })).resolves.toMatchObject({
      data: [
        expect.objectContaining({
          action: "HOUSEKEEPING_MATERIAL_MOVEMENT_POSTED",
          targetType: "HOUSEKEEPING_MATERIAL_MOVEMENT",
        }),
      ],
    });
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
