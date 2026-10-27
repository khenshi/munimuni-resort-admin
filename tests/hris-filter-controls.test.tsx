// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AttendancePanel } from "@/app/(dashboard)/hris/components/attendance-panel";
import { LeavePanel } from "@/app/(dashboard)/hris/components/leave-panel";
import { dateRangeForPreset } from "@/app/(dashboard)/hris/components/hris-filter-controls";
import type { HrisDuty } from "@/lib/hris";

const mocks = vi.hoisted(() => ({
  listDuties: vi.fn(),
  listAttendanceCorrections: vi.fn(),
  listLeaves: vi.fn(),
  listStaffProfiles: vi.fn(),
}));

vi.mock("@/lib/hris", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/hris")>()),
  ...mocks,
}));

const departments = [
  {
    id: "dept-1",
    name: "Housekeeping",
    active: true,
    housekeepingEnabled: true,
  },
];

const duty = (id: string, attendance: HrisDuty["attendance"]): HrisDuty => ({
  id,
  staffId: "staff-1",
  rosterId: "roster-1",
  date: "2026-10-27",
  kind: "SHIFT",
  startsAt: "2026-10-27T08:00:00+08:00",
  endsAt: "2026-10-27T17:00:00+08:00",
  released: false,
  attendance,
  attendanceState: attendance ? "RECORDED" : "PENDING",
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.listAttendanceCorrections.mockResolvedValue([]);
  mocks.listStaffProfiles.mockResolvedValue({
    data: [],
    pagination: { page: 1, limit: 100, total: 0, totalPages: 1 },
  });
  mocks.listLeaves.mockResolvedValue([]);
  mocks.listDuties.mockResolvedValue([
    duty("present", {
      id: "attendance-present",
      dutyId: "present",
      version: 1,
      outcome: "PRESENT",
      actualStart: "2026-10-27T08:00:00+08:00",
      actualEnd: "2026-10-27T17:00:00+08:00",
      breakMinutes: 60,
      workedMinutes: 480,
      lateMinutes: 0,
      undertimeMinutes: 0,
    }),
    duty("late", {
      id: "attendance-late",
      dutyId: "late",
      version: 1,
      outcome: "PRESENT",
      actualStart: "2026-10-27T08:15:00+08:00",
      actualEnd: "2026-10-27T17:00:00+08:00",
      breakMinutes: 60,
      workedMinutes: 465,
      lateMinutes: 15,
      undertimeMinutes: 0,
    }),
    duty("absent", {
      id: "attendance-absent",
      dutyId: "absent",
      version: 1,
      outcome: "ABSENT",
      actualStart: null,
      actualEnd: null,
      breakMinutes: 0,
      workedMinutes: 0,
      lateMinutes: 0,
      undertimeMinutes: 0,
    }),
  ]);
});

afterEach(() => {
  cleanup();
});

describe("HRIS date and status filters", () => {
  it("calculates the requested Manila date presets", () => {
    expect(dateRangeForPreset("last-7-days", "2026-10-27")).toEqual({
      from: "2026-10-21",
      to: "2026-10-27",
    });
    expect(dateRangeForPreset("this-month", "2026-10-27")).toEqual({
      from: "2026-10-01",
      to: "2026-10-27",
    });
    expect(dateRangeForPreset("last-month", "2026-10-27")).toEqual({
      from: "2026-09-01",
      to: "2026-09-30",
    });
  });

  it("uses the current Manila month by default and filters attendance status with feedback", async () => {
    render(
      <AttendancePanel
        departments={departments}
        canRecord={false}
        canApprove={false}
      />,
    );

    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(4));
    expect(screen.getByRole("combobox", { name: "Date range" })).toHaveValue(
      "this-month",
    );
    const status = screen.getByRole("combobox", { name: "Attendance status" });
    expect(status).toHaveValue("ALL");

    fireEvent.change(status, { target: { value: "LATE" } });
    await waitFor(() => expect(mocks.listDuties).toHaveBeenCalledTimes(2));
    expect(status).toHaveValue("LATE");
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getAllByText("Present").length).toBeGreaterThanOrEqual(1);
  });

  it("loads approved leave data only for the On Leave attendance filter", async () => {
    mocks.listDuties.mockResolvedValue([duty("on-leave", null)]);
    mocks.listLeaves.mockResolvedValue([
      {
        id: "leave-1",
        staffId: "staff-1",
        leaveTypeId: "vacation",
        leaveTypeName: "Vacation",
        from: "2026-10-27",
        to: "2026-10-27",
        reason: "Rest",
        requestedBy: "staff-1",
        status: "APPROVED",
        reviewedBy: "manager-1",
        reviewReason: null,
        createdAt: "2026-10-20T00:00:00Z",
      },
    ]);
    render(
      <AttendancePanel
        departments={departments}
        canRecord={false}
        canApprove={false}
      />,
    );
    await waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(2));
    expect(mocks.listLeaves).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByRole("combobox", { name: "Attendance status" }),
      { target: { value: "ON_LEAVE" } },
    );
    await waitFor(() => expect(mocks.listLeaves).toHaveBeenCalledTimes(1));
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it("applies custom Leave date ranges and filters withdrawn requests", async () => {
    mocks.listLeaves.mockResolvedValue([
      {
        id: "leave-withdrawn",
        staffId: "staff-1",
        leaveTypeId: "vacation",
        leaveTypeName: "Vacation",
        from: "2026-10-01",
        to: "2026-10-03",
        reason: "Rest",
        requestedBy: "staff-1",
        status: "WITHDRAWN",
        reviewedBy: null,
        reviewReason: null,
        createdAt: "2026-09-20T00:00:00Z",
      },
    ]);
    render(
      <LeavePanel
        departments={departments}
        leaveTypes={[]}
        canManage={false}
        canApprove={false}
      />,
    );
    await screen.findByText("Vacation");
    fireEvent.change(screen.getByRole("combobox", { name: "Date range" }), {
      target: { value: "custom" },
    });
    fireEvent.change(screen.getByLabelText("Custom start date"), {
      target: { value: "2026-10-01" },
    });
    fireEvent.change(screen.getByLabelText("Custom end date"), {
      target: { value: "2026-10-03" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply range" }));
    await waitFor(() =>
      expect(mocks.listLeaves).toHaveBeenLastCalledWith({
        from: "2026-10-01",
        to: "2026-10-03",
        departmentId: undefined,
      }),
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Leave status" }), {
      target: { value: "WITHDRAWN" },
    });
    expect(screen.getAllByText("Withdrawn").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("combobox", { name: "Leave status" })).toHaveValue(
      "WITHDRAWN",
    );
  });
});
