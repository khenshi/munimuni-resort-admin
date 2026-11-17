import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getNotificationUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications/notifications-api";

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));

vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiRequest: mocks.apiRequest,
}));

const notification = {
  id: "notification-id",
  type: "BOOKING_CHANGE_PAYMENT_REQUIRED",
  title: "Booking change payment required",
  message: "Payment is required for the requested booking change.",
  resourceType: "BOOKING_CHANGE",
  resourceId: "reservation-id",
  createdAt: "2026-10-14T12:00:00.000Z",
  readAt: null,
};

beforeEach(() => mocks.apiRequest.mockReset());

describe("notifications API", () => {
  it("serializes inbox query fields and validates notification data", async () => {
    mocks.apiRequest.mockResolvedValue({
      data: [notification],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    await expect(
      listNotifications({ page: 1, limit: 20, unreadOnly: true }),
    ).resolves.toEqual({
      data: [notification],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    expect(mocks.apiRequest).toHaveBeenCalledWith(
      "/notifications?page=1&limit=20&unreadOnly=true",
    );
  });

  it("validates unread counts and rejects unknown notification shapes", async () => {
    mocks.apiRequest.mockResolvedValueOnce({ unreadCount: 3 });
    await expect(getNotificationUnreadCount()).resolves.toEqual({
      unreadCount: 3,
    });

    mocks.apiRequest.mockResolvedValueOnce({
      data: [{ ...notification, resourceType: "UNKNOWN" }],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    await expect(listNotifications()).rejects.toMatchObject({ status: 502 });
  });

  it("uses idempotent read endpoints", async () => {
    mocks.apiRequest.mockResolvedValue(undefined);

    await markNotificationRead("notification/id");
    await markAllNotificationsRead();

    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      1,
      "/notifications/notification%2Fid/read",
      { method: "PATCH" },
    );
    expect(mocks.apiRequest).toHaveBeenNthCalledWith(
      2,
      "/notifications/read-all",
      { method: "PATCH" },
    );
  });
});
