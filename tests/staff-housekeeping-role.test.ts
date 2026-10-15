import { afterEach, describe, expect, it, vi } from "vitest";
import { listRoles, listStaff } from "@/lib/staff/staff-api";

afterEach(() => vi.unstubAllGlobals());

describe("staff lookup compatibility", () => {
  it("accepts new backend account roles", async () => {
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
                role: "HR",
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

    expect(result.data[0]?.role).toBe("HR");
  });

  it("accepts the Finance role from the backend role catalog", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              key: "FINANCE",
              name: "Finance",
              description: "Revenue reporting only",
              permissions: ["revenue:read"],
            },
          ]),
          { headers: { "content-type": "application/json" } },
        ),
      ),
    );

    const result = await listRoles();

    expect(result).toEqual([
      {
        key: "FINANCE",
        name: "Finance",
        description: "Revenue reporting only",
        permissions: ["revenue:read"],
      },
    ]);
  });
});
