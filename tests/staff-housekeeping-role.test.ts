import { afterEach, describe, expect, it, vi } from "vitest";
import { listStaff } from "@/lib/staff/staff-api";

afterEach(() => vi.unstubAllGlobals());

describe("staff lookup compatibility", () => {
  it("accepts the backend HOUSEKEEPING role for assignee dropdowns", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "staff-1",
                email: "housekeeping@example.com",
                firstName: "House",
                lastName: "Keeper",
                status: "ACTIVE",
                mustChangePassword: false,
                role: "HOUSEKEEPING",
                lastLoginAt: null,
                createdAt: "2026-09-27T00:00:00.000Z",
                updatedAt: "2026-09-27T00:00:00.000Z",
              },
            ],
            pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
          }),
          { headers: { "content-type": "application/json" } },
        ),
      ),
    );

    const result = await listStaff({ page: 1, limit: 100, status: "ACTIVE" });

    expect(result.data[0]?.role).toBe("HOUSEKEEPING");
  });
});
