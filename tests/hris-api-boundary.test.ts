import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/api";
import {
  createLeave,
  createMyLeave,
  listMyLeaves,
  withdrawMyLeave,
  reviewLeave,
  recordAttendance,
  createAttendanceCorrection,
} from "@/lib/hris/hris-api";
vi.mock("@/lib/api", async (original) => ({
  ...(await original<typeof import("@/lib/api")>()),
  apiRequest: vi.fn(),
}));
const request = vi.mocked(apiRequest);
const leave = {
  id: "leave/1",
  staffId: "staff-1",
  from: "2026-10-29",
  to: "2026-10-30",
  reason: "Rest",
  requestedBy: "user-1",
  status: "PENDING",
  reviewedBy: null,
  reviewReason: null,
  createdAt: "2026-10-29T00:00:00Z",
};
const attendance = {
  outcome: "ABSENT" as const,
  actualStart: null,
  actualEnd: null,
  breakMinutes: 0,
};
const correction = {
  id: "c1",
  attendanceId: "a1",
  baseVersion: 1,
  requestedBy: "u1",
  proposal: attendance,
  reason: "Fix",
  status: "PENDING",
  reviewedBy: null,
  reviewReason: null,
  createdAt: "2026-10-29T00:00:00Z",
};
afterEach(() => vi.resetAllMocks());
describe("HRIS leave and attendance boundary", () => {
  it("keeps administrative leave route and strips obsolete request/response fields", async () => {
    request.mockResolvedValue({
      ...leave,
      leaveTypeId: "old",
      leaveTypeName: "Old",
    });
    const input = {
      staffId: "s1",
      from: leave.from,
      to: leave.to,
      reason: "Rest",
      leaveTypeId: "old",
    };
    expect(await createLeave(input)).toEqual(leave);
    expect(request).toHaveBeenCalledWith("/hris/leaves", {
      method: "POST",
      body: JSON.stringify({
        staffId: "s1",
        from: leave.from,
        to: leave.to,
        reason: "Rest",
      }),
    });
  });
  it("uses own leave routes, omits staff identity, and supports optional withdrawal reason", async () => {
    request.mockResolvedValueOnce([leave]).mockResolvedValue(leave);
    expect(await listMyLeaves({ from: leave.from, to: leave.to })).toEqual([
      leave,
    ]);
    expect(request).toHaveBeenLastCalledWith(
      "/hris/me/leaves?from=2026-10-29&to=2026-10-30",
    );
    await createMyLeave({ ...leave });
    expect(request).toHaveBeenLastCalledWith("/hris/me/leaves", {
      method: "POST",
      body: JSON.stringify({
        from: leave.from,
        to: leave.to,
        reason: leave.reason,
      }),
    });
    await withdrawMyLeave("leave/1");
    expect(request).toHaveBeenLastCalledWith(
      "/hris/me/leaves/leave%2F1/withdraw",
      { method: "POST", body: "{}" },
    );
    await withdrawMyLeave("leave/1", { reason: "Changed plans" });
    expect(request).toHaveBeenLastCalledWith(
      "/hris/me/leaves/leave%2F1/withdraw",
      { method: "POST", body: JSON.stringify({ reason: "Changed plans" }) },
    );
  });
  it("approves without a reason and excludes duty-release fields", async () => {
    request.mockResolvedValue(leave);
    const input = { decision: "APPROVED" as const, releaseDuties: true };
    await reviewLeave("l1", input);
    expect(request).toHaveBeenLastCalledWith("/hris/leaves/l1/review", {
      method: "POST",
      body: '{"decision":"APPROVED"}',
    });
    await reviewLeave("l1", { decision: "REJECTED", reason: "Coverage" });
    expect(request).toHaveBeenLastCalledWith("/hris/leaves/l1/review", {
      method: "POST",
      body: '{"decision":"REJECTED","reason":"Coverage"}',
    });
  });
  it("omits initial attendance reason and chooses correction scope", async () => {
    request.mockResolvedValue({
      ...attendance,
      id: "a1",
      dutyId: "d1",
      version: 1,
      workedMinutes: 0,
      lateMinutes: 0,
      undertimeMinutes: 0,
    });
    await recordAttendance("d1", {
      ...attendance,
      reason: "legacy",
    } as typeof attendance);
    expect(request).toHaveBeenLastCalledWith("/hris/duties/d1/attendance", {
      method: "POST",
      body: JSON.stringify(attendance),
    });
    request.mockResolvedValue(correction);
    const input = { version: 1, proposal: attendance, reason: "Fix" };
    await createAttendanceCorrection("a/1", input);
    expect(request).toHaveBeenLastCalledWith(
      "/hris/attendance/a%2F1/corrections",
      { method: "POST", body: JSON.stringify(input) },
    );
    await createAttendanceCorrection("a/1", input, "me");
    expect(request).toHaveBeenLastCalledWith(
      "/hris/me/attendance/a%2F1/corrections",
      { method: "POST", body: JSON.stringify(input) },
    );
  });
  it.each([
    { ...leave, reason: null },
    { ...leave, reviewedBy: 4 },
    { ...leave, from: "2026-02-30" },
    { ...leave, createdAt: "invalid" },
  ])("rejects malformed leave responses", async (value) => {
    request.mockResolvedValue(value);
    await expect(createMyLeave(leave)).rejects.toMatchObject({ status: 502 });
  });
  it("rejects malformed self-service collections and nested correction proposals", async () => {
    request.mockResolvedValue({ data: [] });
    await expect(listMyLeaves(leave)).rejects.toMatchObject({ status: 502 });
    request.mockResolvedValue({
      ...correction,
      proposal: { ...attendance, outcome: "INVALID" },
    });
    await expect(
      createAttendanceCorrection(
        "a1",
        { version: 1, proposal: attendance, reason: "Fix" },
        "me",
      ),
    ).rejects.toMatchObject({ status: 502 });
  });
});
