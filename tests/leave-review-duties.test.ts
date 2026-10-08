import { beforeEach, describe, expect, it, vi } from "vitest";
import { listLeaveConflictingDuties } from "@/lib/hris/leave-review";
import type { HrisDuty } from "@/lib/hris";
const mocks = vi.hoisted(() => ({ listDuties: vi.fn() }));
vi.mock("@/lib/hris/hris-api", () => mocks);
beforeEach(() => vi.resetAllMocks());
const duty: HrisDuty = {
  id: "overnight",
  staffId: "staff-1",
  rosterId: "roster-1",
  date: "2026-10-05",
  kind: "SHIFT",
  startsAt: "2026-10-05T22:00:00+08:00",
  endsAt: "2026-10-06T06:00:00+08:00",
  released: false,
  attendance: null,
  attendanceState: "PENDING",
};
describe("Leave duty preview", () => {
  it("includes previous-night overlap and excludes boundary-only, released and day-off duties", async () => {
    mocks.listDuties.mockResolvedValue([
      duty,
      { ...duty, id: "released", released: true },
      { ...duty, id: "day-off", kind: "DAY_OFF", startsAt: null, endsAt: null },
      { ...duty, id: "touches-start", endsAt: "2026-10-06T00:00:00+08:00" },
      {
        ...duty,
        id: "touches-end",
        startsAt: "2026-10-07T00:00:00+08:00",
        endsAt: "2026-10-07T08:00:00+08:00",
      },
    ]);
    expect(
      await listLeaveConflictingDuties({
        staffId: "staff-1",
        from: "2026-10-06",
        to: "2026-10-06",
      }),
    ).toEqual([duty]);
    expect(mocks.listDuties).toHaveBeenCalledWith({
      from: "2026-10-05",
      to: "2026-10-06",
      staffId: "staff-1",
    });
  });
  it("covers a maximum-length leave in chunks within the backend 93-day read limit", async () => {
    mocks.listDuties.mockResolvedValue([]);
    await listLeaveConflictingDuties({
      staffId: "staff-1",
      from: "2026-01-01",
      to: "2027-01-01",
    });
    const queries = mocks.listDuties.mock.calls.map(([q]) => q);
    expect(queries).toHaveLength(4);
    expect(queries[0].from).toBe("2025-12-31");
    expect(queries.at(-1).to).toBe("2027-01-01");
    for (let i = 0; i < queries.length; i++) {
      expect(
        (Date.parse(queries[i].to) - Date.parse(queries[i].from)) / 86400000,
      ).toBeLessThanOrEqual(92);
      expect(queries[i].staffId).toBe("staff-1");
      if (i > 0)
        expect(
          Date.parse(queries[i].from) - Date.parse(queries[i - 1].to),
        ).toBe(86400000);
    }
  });
});
