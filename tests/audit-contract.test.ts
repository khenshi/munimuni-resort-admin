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

  it("accepts seeded, payment-account, and checkout-hold events", async () => {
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
            action: "DEMO_DATA_SEEDED",
            targetType: "SYSTEM",
            targetId: null,
            details: { purpose: "Frontend and API testing" },
            ipAddress: null,
            userAgent: null,
            createdAt: "2026-08-20T08:45:00.000Z",
          },
          {
            id: "6bcaf02e-6d79-43ad-be2e-73438ec81da8",
            actor: null,
            action: "payment_account.created",
            targetType: "PAYMENT_ACCOUNT",
            targetId: "c0cc0389-4b87-481a-a769-1d8244906d52",
            details: null,
            ipAddress: null,
            userAgent: null,
            createdAt: "2026-08-20T08:44:00.000Z",
          },
          {
            id: "7dcaf02e-6d79-43ad-be2e-73438ec81da9",
            actor: null,
            action: "checkout_hold.created",
            targetType: "CHECKOUT_HOLD",
            targetId: "d1dd0389-4b87-481a-a769-1d8244906d53",
            details: null,
            ipAddress: null,
            userAgent: null,
            createdAt: "2026-08-20T08:43:00.000Z",
          },
        ],
        pagination: { page: 1, limit: 20, total: 3, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listAuditLogs({ page: 1, limit: 20 })).resolves.toMatchObject({
      data: [
        expect.objectContaining({
          action: "DEMO_DATA_SEEDED",
          targetType: "SYSTEM",
        }),
        expect.objectContaining({
          action: "payment_account.created",
          targetType: "PAYMENT_ACCOUNT",
        }),
        expect.objectContaining({
          action: "checkout_hold.created",
          targetType: "CHECKOUT_HOLD",
        }),
      ],
    });
  });

  it("accepts newer housekeeping task-type audit events", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          {
            id: "8ecaf02e-4b79-43ad-be2e-73438ec81da8",
            actor: null,
            action: "HOUSEKEEPING_TASK_TYPE_MATERIALS_UPDATED",
            targetType: "HOUSEKEEPING_TASK_TYPE",
            targetId: "e2cc0389-4b87-481a-a769-1d8244906d54",
            details: null,
            ipAddress: null,
            userAgent: null,
            createdAt: "2026-08-20T08:42:00.000Z",
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listAuditLogs({ page: 1, limit: 20 })).resolves.toMatchObject({
      data: [
        expect.objectContaining({
          action: "HOUSEKEEPING_TASK_TYPE_MATERIALS_UPDATED",
          targetType: "HOUSEKEEPING_TASK_TYPE",
        }),
      ],
    });
  });

  it("accepts booking date block audit events from the seeded backend", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [
          {
            id: "9fcaf02e-4b79-43ad-be2e-73438ec81da5",
            actor: null,
            action: "BOOKING_DATE_BLOCK_CREATED",
            targetType: "BOOKING_DATE_BLOCK",
            targetId: "f3cc0389-4b87-481a-a769-1d8244906d55",
            details: {
              startDate: "2026-12-01",
              endDate: "2026-12-04",
              status: "ACTIVE",
            },
            detailLabels: {},
            ipAddress: null,
            userAgent: null,
            createdAt: "2026-11-15T08:42:00.000Z",
          },
          {
            id: "afcaf02e-4b79-43ad-be2e-73438ec81da6",
            actor: null,
            action: "BOOKING_DATE_BLOCK_DEACTIVATED",
            targetType: "BOOKING_DATE_BLOCK",
            targetId: "f3cc0389-4b87-481a-a769-1d8244906d55",
            details: {
              beforeStatus: "ACTIVE",
              afterStatus: "INACTIVE",
            },
            detailLabels: {},
            ipAddress: null,
            userAgent: null,
            createdAt: "2026-11-15T08:43:00.000Z",
          },
        ],
        pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(listAuditLogs({ page: 1, limit: 20 })).resolves.toMatchObject({
      data: [
        expect.objectContaining({
          action: "BOOKING_DATE_BLOCK_CREATED",
          targetType: "BOOKING_DATE_BLOCK",
        }),
        expect.objectContaining({
          action: "BOOKING_DATE_BLOCK_DEACTIVATED",
          targetType: "BOOKING_DATE_BLOCK",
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
