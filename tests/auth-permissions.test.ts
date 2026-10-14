import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, setUnauthorizedHandler } from "@/lib/api/client";
import { clearAccessToken, setAccessToken } from "@/lib/api/auth-token";
import { getAccessToken } from "@/lib/api/auth-token";
import { invalidateAuthSession, refreshSession } from "@/lib/auth/auth-api";
import { hasPermission, permissions } from "@/lib/auth/permissions";

afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
  clearAccessToken();
});
describe("authentication and permissions", () => {
  it("retries one 401 once with the refreshed memory token", async () => {
    setAccessToken("expired");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ statusCode: 401, message: "Expired" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const refresh = vi.fn(async () => {
      setAccessToken("renewed");
      return true;
    });
    setUnauthorizedHandler(refresh);
    await expect(apiRequest("/protected")).resolves.toEqual({ ok: true });
    expect(refresh).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("does not restore a refresh response after the session is invalidated", async () => {
    let resolveRefresh!: (response: Response) => void;
    const pendingRefresh = new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    });
    const fetchMock = vi.fn().mockReturnValue(pendingRefresh);
    vi.stubGlobal("fetch", fetchMock);

    const refresh = refreshSession();
    invalidateAuthSession();
    resolveRefresh(
      new Response(
        JSON.stringify({
          accessToken: "stale",
          tokenType: "Bearer",
          expiresIn: 900,
          user: {
            id: "1",
            email: "staff@example.com",
            firstName: "Staff",
            lastName: "Member",
            role: "ADMIN",
            permissions: [],
            mustChangePassword: false,
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      ),
    );

    await expect(refresh).resolves.toBeNull();
    expect(getAccessToken()).toBeNull();
  });
  it("uses backend permissions as UX gates", () => {
    const user = {
      id: "1",
      email: "a@b.com",
      firstName: "A",
      lastName: "B",
      role: "FRONT_DESK",
      permissions: [permissions.reservationsRead],
      mustChangePassword: false,
    };
    expect(hasPermission(user, permissions.reservationsRead)).toBe(true);
    expect(hasPermission(user, permissions.rentalsReturn)).toBe(false);
  });
  it("exposes booking-change and fee-waiver permission keys", () => {
    expect(permissions.reservationsReviewRequests).toBe(
      "reservations:review_requests",
    );
    expect(permissions.reservationsAmend).toBe("reservations:amend");
    expect(permissions.reservationsCancel).toBe("reservations:cancel");
    expect(permissions.bookingFeesWaive).toBe("booking-fees:waive");
  });
  it("keeps Booking Extras read and mutation permissions independent", () => {
    const user = {
      id: "2",
      email: "catalog@example.com",
      firstName: "Catalog",
      lastName: "Reader",
      role: "MANAGER",
      permissions: [permissions.bookingExtrasRead],
      mustChangePassword: false,
    };

    expect(hasPermission(user, permissions.bookingExtrasRead)).toBe(true);
    expect(hasPermission(user, permissions.bookingExtrasCreate)).toBe(false);
    expect(hasPermission(user, permissions.bookingExtrasUpdate)).toBe(false);
  });
  it("keeps housekeeping tasks and material inventory permissions independent", () => {
    const user = {
      id: "3",
      email: "housekeeping@example.com",
      firstName: "House",
      lastName: "Keeper",
      role: "HOUSEKEEPING",
      permissions: [
        permissions.housekeepingRead,
        permissions.housekeepingInventoryIssue,
      ],
      mustChangePassword: false,
    };

    expect(hasPermission(user, permissions.housekeepingRead)).toBe(true);
    expect(hasPermission(user, permissions.housekeepingAssign)).toBe(false);
    expect(hasPermission(user, permissions.housekeepingInventoryRead)).toBe(
      false,
    );
    expect(hasPermission(user, permissions.housekeepingInventoryIssue)).toBe(
      true,
    );
    expect(hasPermission(user, permissions.housekeepingInventoryStockIn)).toBe(
      false,
    );
    expect(hasPermission(user, permissions.housekeepingInventoryReturn)).toBe(
      false,
    );
    expect(hasPermission(user, permissions.housekeepingInventoryAdjust)).toBe(
      false,
    );
  });
});
