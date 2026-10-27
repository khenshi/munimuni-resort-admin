// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RostersPanel } from "@/app/(dashboard)/hris/components/rosters-panel";
import { AttendancePanel } from "@/app/(dashboard)/hris/components/attendance-panel";
import { LeavePanel } from "@/app/(dashboard)/hris/components/leave-panel";
import { Select } from "@/components/ui";

const mocks = vi.hoisted(() => ({
  listRosters: vi.fn(),
  listStaffProfiles: vi.fn(),
  saveRoster: vi.fn(),
  publishRoster: vi.fn(),
  listDuties: vi.fn(),
  listAttendanceCorrections: vi.fn(),
  listLeaves: vi.fn(),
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
const staff = [
  {
    id: "staff-1",
    employeeNumber: "EMP-001",
    firstName: "Mara",
    lastName: "Reyes",
  },
];
afterEach(cleanup);
beforeEach(() => {
  vi.resetAllMocks();
  mocks.listStaffProfiles.mockResolvedValue({ data: staff });
  mocks.listRosters.mockResolvedValue([]);
  mocks.listDuties.mockResolvedValue([]);
  mocks.listAttendanceCorrections.mockResolvedValue([]);
  mocks.listLeaves.mockResolvedValue([]);
});
describe("HRIS polished workflows", () => {
  it("keeps roster edits identical between week/list views and saves the original versioned payload", async () => {
    const entries = [
      { staffId: "staff-1", date: "2026-10-06", kind: "DAY_OFF" },
      {
        staffId: "staff-1",
        date: "2026-10-05",
        kind: "SHIFT",
        startsAt: "2026-10-05T08:00:00+08:00",
        endsAt: "2026-10-05T17:00:00+08:00",
      },
    ];
    const roster = {
      id: "roster-1",
      departmentId: "dept-1",
      weekStart: "2026-10-05",
      version: 3,
      publishedVersion: 2,
      draft: entries,
    };
    mocks.listRosters.mockResolvedValue([roster]);
    mocks.saveRoster.mockResolvedValue({
      ...roster,
      version: 4,
      draft: [entries[1]],
    });
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    fireEvent.change(screen.getByLabelText(/^Week of/), {
      target: { value: "2026-10-05" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Department" }), {
      target: { value: "dept-1" },
    });
    await screen.findByRole("button", {
      name: "More actions for day off for Mara Reyes on 2026-10-06",
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "More actions for day off for Mara Reyes on 2026-10-06",
      }),
    );
    fireEvent.click(
      screen.getByRole("menuitem", {
        name: "Delete day off for Mara Reyes on 2026-10-06",
      }),
    );
    fireEvent.click(screen.getByRole("tab", { name: "List" }));
    expect(screen.getAllByRole("row")).toHaveLength(2);
    expect(screen.getByText("8:00 AM–5:00 PM")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() =>
      expect(mocks.saveRoster).toHaveBeenCalledWith({
        departmentId: "dept-1",
        weekStart: "2026-10-05",
        version: 3,
        entries: [entries[1]],
      }),
    );
    await screen.findByText("Draft saved.");
    fireEvent.click(screen.getByRole("tab", { name: "Week" }));
    expect(
      screen.queryByRole("button", { name: /Remove day off/ }),
    ).not.toBeInTheDocument();
  });
  it("disables roster mutations when a load fails and allows a refresh retry", async () => {
    mocks.listRosters
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("Unavailable"));
    render(<RostersPanel departments={departments} templates={[]} canManage />);
    fireEvent.change(screen.getByRole("combobox", { name: "Department" }), {
      target: { value: "dept-1" },
    });
    await screen.findByText("Roster unavailable");
    expect(screen.getByRole("button", { name: "Save draft" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(screen.queryByText("No duties this week")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await screen.findByRole("region", { name: "Weekly roster" });
    expect(screen.getByRole("button", { name: "Add duty" })).toBeEnabled();
  });
  it("distinguishes an attendance loading failure from an empty queue and retries", async () => {
    let reject!: (reason: Error) => void;
    mocks.listDuties.mockReturnValueOnce(
      new Promise((_, fail) => {
        reject = fail;
      }),
    );
    render(<AttendancePanel departments={departments} canRecord canApprove />);
    expect(screen.getByText("Loading published duties…")).toBeInTheDocument();
    expect(screen.queryByText("No published duties")).not.toBeInTheDocument();
    reject(new Error("Unavailable"));
    await screen.findByText(
      "Attendance records could not be loaded. Check your filters and try again.",
    );
    expect(screen.queryByText("No published duties")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("No duties for these filters.");
  });
  it("distinguishes leave loading failures from empty results and retries", async () => {
    mocks.listLeaves.mockRejectedValueOnce(new Error("Unavailable"));
    render(
      <LeavePanel
        departments={departments}
        leaveTypes={[]}
        canManage={false}
        canApprove={false}
      />,
    );
    await screen.findByRole("heading", {
      name: "Leave requests could not be loaded",
    });
    expect(
      screen.queryByRole("heading", { name: "No leave requests" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("heading", { name: "No leave requests" });
  });
  it("preserves backend identifiers with native options and the existing string-options API", () => {
    render(
      <>
        <Select aria-label="Department" defaultValue="dept-1">
          <option value="dept-1">Housekeeping</option>
        </Select>
        <Select
          aria-label="Status"
          options={["Active", "Ended"]}
          defaultValue="Ended"
        />
      </>,
    );
    expect(screen.getByRole("combobox", { name: "Department" })).toHaveValue(
      "dept-1",
    );
    expect(
      within(screen.getByRole("combobox", { name: "Department" })).getByRole(
        "option",
        { name: "Housekeeping" },
      ),
    ).toHaveValue("dept-1");
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveValue(
      "Ended",
    );
  });
});
