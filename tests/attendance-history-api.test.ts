import { beforeEach, describe, expect, it, vi } from "vitest";
const request = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiRequest: request,
}));
import { listAttendanceHistory } from "@/lib/hris/hris-api";
beforeEach(() => vi.resetAllMocks());
describe("attendance history boundary", () => {
  it("uses the existing encoded route and preserves snapshots", async () => {
    const entries = [
      {
        version: 1,
        actorId: "actor",
        reason: null,
        createdAt: "2026-01-02T00:00:00Z",
        snapshot: { outcome: "PRESENT", breakMinutes: 0 },
      },
    ];
    request.mockResolvedValue(entries);
    expect(await listAttendanceHistory("attendance/id")).toEqual(entries);
    expect(request).toHaveBeenCalledWith(
      "/hris/attendance/attendance%2Fid/history",
    );
  });
  it.each([
    {},
    [
      {
        version: 1,
        actorId: "actor",
        reason: "reason",
        createdAt: "invalid",
        snapshot: {},
      },
    ],
    [
      {
        version: 1,
        actorId: "actor",
        reason: "reason",
        createdAt: "2026-01-02T00:00:00Z",
        snapshot: null,
      },
    ],
  ])("rejects invalid history responses", async (value) => {
    request.mockResolvedValue(value);
    await expect(listAttendanceHistory("attendance")).rejects.toMatchObject({
      status: 502,
    });
  });
});
